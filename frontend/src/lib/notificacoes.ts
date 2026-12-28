import type { Notificacao, Sinal, VistaAviso } from "@/types/notificacao.types";
import { formatarEuros, formatarQuando, plural } from "./formatar";
import { NOMES_PONTO } from "./preco";

const quem = (n: Notificacao) => n.pessoa ?? "Uma pessoa";
const DECISOES = { aprovada: "Consulta aprovada", alteracoes: "Alterações pedidas", recusada: "Consulta recusada" };
const DA_DECISAO = { aprovada: "livre", alteracoes: "perigo", recusada: "proibicao" } as const;
/** O sinal de cada aviso: azul redondo se há algo a fazer, quadrado se é só para saber. */
export function sinalDe(n: Notificacao): Sinal {
  if (n.tipo === "avaliacao-pedida" || n.tipo === "pedido-cliente") return "obrigacao";
  if (n.tipo === "avaliacao-decidida") return DA_DECISAO[n.dados.decisao];
  if (n.tipo === "alteracoes-aceites" || (n.tipo === "processo-mudou" && n.dados.estado === "feito")) return "livre";
  return n.tipo === "garagem-parado" ? "perigo" : n.tipo === "stock-estado" && n.dados.estado === "concluido" ? "livre" : "informacao";
}
const GARAGEM = "/painel/garagem";
/** Um só carro abre logo; vários abrem a lista. */
const naGaragem = (carros: { id: string }[], total: number) => (total === 1 && carros[0] ? `${GARAGEM}?carro=${carros[0].id}` : GARAGEM);
function comValor({ carros, total }: Extract<Notificacao, { tipo: "garagem-valor" }>["dados"]) {
  const c = carros[0], preco = c?.mercado ?? null;
  if (total > 1 || !c) return `Já pode ver o preço de hoje de ${plural(total, "carro", "carros")} da garagem.`;
  if (preco === null) return `${c.carro}: não há carros semelhantes suficientes para dar um preço.`;
  return `${c.carro}: ${formatarEuros(preco)}${c.antes === null ? "." : c.antes === preco ? ", igual ao aviso anterior." : `. No aviso anterior: ${formatarEuros(c.antes)}.`}`;
}
function parados({ carros, total }: Extract<Notificacao, { tipo: "garagem-parado" }>["dados"]) {
  const c = carros[0];
  if (total > 1 || !c) return `${plural(total, "carro chegou", "carros chegaram")} hoje aos 30, 60 ou 90 dias no stand.`;
  return `${c.carro} está há ${c.dias} dias no stand.${c.mercado === null ? "" : ` Preço de mercado: ${formatarEuros(c.mercado)}.`}${c.precoComLucro === null ? "" : ` Preço que mantém o lucro: ${formatarEuros(c.precoComLucro)}.`}`;
}
function resumo({ zona, parados: p, acima, depressa }: Extract<Notificacao, { tipo: "resumo-semanal" }>["dados"]) {
  return [
    p.total && `${plural(p.total, "carro", "carros")} há 30 dias ou mais no stand.`, acima.total && `${plural(acima.total, "anunciado", "anunciados")} acima do preço de mercado.`,
    depressa.length && `Saem depressa na zona (${zona}): ${depressa.map((c) => c.carro).join(", ")}.`,
  ].filter(Boolean).join(" ");
}
const novos = ({ carro, zona, total, precoDe, precoAte }: Extract<Notificacao, { tipo: "mercado-aviso" }>["dados"]) =>
  `${carro}, ${zona}: ${plural(total, "anúncio novo", "anúncios novos")}, ${precoDe === precoAte ? `a ${formatarEuros(precoDe)}` : `de ${formatarEuros(precoDe)} a ${formatarEuros(precoAte)}`}.`;
/** O que aconteceu à consulta. Nas outras mudanças diz-se o nome que a loja deu à coluna. */
function mudou(n: Extract<Notificacao, { tipo: "processo-mudou" }>): Pick<VistaAviso, "titulo" | "texto"> {
  const { estado, passo, carro } = n.dados;
  if (estado === "feito") return { titulo: "Negócio feito", texto: `${quem(n)} fechou o negócio: ${carro}.` };
  if (estado === "perdido") return { titulo: "Negócio perdido", texto: `${quem(n)} deu o negócio como perdido: ${carro}.` };
  if (estado === "proposta") return { titulo: "Proposta ao cliente", texto: `${quem(n)} avançou para a proposta: ${carro}.` };
  return { titulo: "Consulta mudou de coluna", texto: `${quem(n)} passou ${carro}${passo ? ` para “${passo}”` : " para outra coluna"}.` };
}
function mensagens(n: Extract<Notificacao, { tipo: "mensagem" }>): Pick<VistaAviso, "titulo" | "texto"> {
  const { onde, nome, total } = n.dados;
  return { titulo: total === 1 ? "Mensagem nova" : `${total} mensagens novas`, texto: onde === "direta" ? `De ${quem(n)}.` : `${onde === "geral" ? "Em Toda a loja" : `No grupo ${nome ?? ""}`.trim()}. ${total === 1 ? "De" : "A última é de"} ${quem(n)}.` };
}
/** O que se lê em cada aviso e para onde leva. */
function textosDe(n: Notificacao): Pick<VistaAviso, "titulo" | "texto" | "href"> {
  if (n.tipo === "avaliacao-pedida") return { titulo: "Avaliação pedida", texto: `${quem(n)} pediu a avaliação de ${n.dados.carro}.`, href: n.dados.caminho };
  if (n.tipo === "avaliacao-decidida") return { titulo: DECISOES[n.dados.decisao], texto: `${quem(n)} respondeu à sua consulta: ${n.dados.carro}.${n.dados.pontos?.length ? ` Para alterar: ${n.dados.pontos.map((p) => NOMES_PONTO[p]).join(", ")}.` : ""}`, href: n.dados.caminho };
  if (n.tipo === "alteracoes-aceites") return { titulo: "Alterações aceites", texto: `${quem(n)} aceitou as alterações que pediu em ${n.dados.carro}. A consulta ficou aprovada.`, href: n.dados.caminho };
  if (n.tipo === "processo-mudou") return { ...mudou(n), href: n.dados.caminho };
  if (n.tipo === "mensagem") return { ...mensagens(n), href: `/painel/chat?conversa=${n.dados.conversa}` };
  if (n.tipo === "garagem-valor") return { titulo: "Preço de mercado", texto: comValor(n.dados), href: naGaragem(n.dados.carros, n.dados.total) };
  if (n.tipo === "garagem-parado") return { titulo: "Carros parados", texto: parados(n.dados), href: naGaragem(n.dados.carros, n.dados.total) };
  if (n.tipo === "stock-estado") return n.dados.estado === "concluido" ? { titulo: "Stock tratado", texto: `Os carros de ${n.dados.ficheiro} já estão na garagem.`, href: GARAGEM } : { titulo: "Stock em tratamento", texto: `Estamos a tratar o ficheiro ${n.dados.ficheiro}.`, href: GARAGEM };
  if (n.tipo === "mercado-aviso") return { titulo: "Anúncios novos", texto: novos(n.dados), href: `/painel/mercado?aviso=${n.dados.aviso}` };
  if (n.tipo === "resumo-semanal") return { titulo: "Resumo da semana", texto: resumo(n.dados), href: "/painel/mercado" };
  if (n.tipo === "pedido-cliente") return { titulo: "Pedido de um cliente", texto: `${quem(n)}, de ${n.dados.concelho}, quer ${n.dados.operacao} ${n.dados.carro}.${n.dados.semelhante ? ` Na garagem: ${n.dados.semelhante}.` : ""} Responder para ${n.dados.contacto}.`, href: `mailto:${n.dados.contacto}` };
  const funcao = n.dados.funcao;
  if (n.tipo === "convite-aceite") return { titulo: "Convite aceite", texto: `${quem(n)} entrou na loja como ${funcao}.`, href: "/painel/colaboradores" };
  return { titulo: `Agora é ${funcao}`, texto: `${quem(n)} mudou a sua função na loja ${n.loja ?? ""}`.trim() + ".", href: funcao === "gerente" ? "/painel/colaboradores" : "/painel" };
}
export const montarAviso = (n: Notificacao, agora: Date): VistaAviso => ({ id: n.id, tipo: n.tipo, sinal: sinalDe(n), ...textosDe(n), quando: formatarQuando(n.criadaEm, agora), porLer: !n.lida });
