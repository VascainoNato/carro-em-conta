import type { Mudanca, Notificacao, Sinal, VistaAviso } from "@/types/notificacao.types";
import { formatarData, formatarEuros, formatarNumero, formatarQuando, plural } from "./formatar";
import { PRAZOS } from "./interesse";
import { NOMES_PONTO } from "./preco";
import { linkMeuPedido, linkSolicitacao, textoFase } from "./solicitacoes";

const quem = (n: Notificacao) => n.pessoa ?? "Uma pessoa";
const DECISOES = { aprovada: "Consulta aprovada", alteracoes: "Alterações pedidas", recusada: "Consulta recusada" };
const DA_DECISAO = { aprovada: "livre", alteracoes: "perigo", recusada: "proibicao" } as const;
const DA_RESPOSTA = { falar: "livre", confirmar: "livre", recusar: "proibicao", "ainda-nao": "informacao" } as const;
const RESPOSTAS = {
  falar: { titulo: "O cliente quer falar", texto: "O cliente quer falar consigo sobre a proposta" }, recusar: { titulo: "Sem interesse", texto: "O cliente não tem interesse na proposta" },
  confirmar: { titulo: "Negócio confirmado", texto: "O cliente confirmou o negócio" }, "ainda-nao": { titulo: "Negócio por fechar", texto: "O cliente diz que o negócio ainda não está feito" },
};
/** O sinal de cada aviso: azul redondo se há algo a fazer, quadrado se é só para saber. */
export function sinalDe(n: Notificacao): Sinal {
  if (n.tipo === "avaliacao-pedida" || n.tipo === "pedido-cliente" || n.tipo === "solicitacao-nova" || n.tipo === "solicitacao-pergunta" || n.tipo === "pedido-atribuido") return "obrigacao";
  if (n.tipo === "pedido-encerrado" || (n.tipo === "solicitacao-fase" && n.dados.fase === "desistiu")) return "proibicao";
  if (n.tipo === "solicitacao-fase" && n.dados.fase === "proposta") return "livre";
  if (n.tipo === "pedido-resposta") return DA_RESPOSTA[n.dados.resposta];
  if (n.tipo === "solicitacao-fase" && n.dados.fase === "confirmar") return "obrigacao";
  if (n.tipo === "avaliacao-decidida") return DA_DECISAO[n.dados.decisao];
  if (n.tipo === "alteracoes-aceites" || (n.tipo === "processo-mudou" && n.dados.estado === "feito")) return "livre";
  return n.tipo === "garagem-parado" ? "perigo" : n.tipo === "stock-estado" && n.dados.estado === "concluido" ? "livre" : "informacao";
}
const GARAGEM = "/painel/garagem";
/** Um só carro abre logo; vários abrem a lista. */
const naGaragem = (carros: { id: string }[], total: number) => (total === 1 && carros[0] ? `${GARAGEM}?carro=${carros[0].id}` : GARAGEM);
function comValor({ carros, total }: Extract<Notificacao, { tipo: "garagem-valor" }>["dados"]) {
  const c = carros[0], preco = c?.mercado ?? null;
  if (total > 1 || !c) return `Já pode ver o preço de hoje de ${plural(total, "veículo", "veículos")} da garagem.`;
  if (preco === null) return `${c.carro}: não há veículos semelhantes suficientes para dar um preço.`;
  return `${c.carro}: ${formatarEuros(preco)}${c.antes === null ? "." : c.antes === preco ? ", igual ao aviso anterior." : `. No aviso anterior: ${formatarEuros(c.antes)}.`}`;
}
const oQueMudou = ({ antes, agora }: Mudanca, escrever: (n: number) => string) => `${agora > antes ? "subiu" : "desceu"} ${Math.round((Math.abs(agora - antes) * 100) / antes)}%, de ${escrever(antes)} para ${escrever(agora)}`;
function tendencia({ carros, total }: Extract<Notificacao, { tipo: "garagem-tendencia" }>["dados"]) {
  const c = carros[0];
  if (total > 1 || !c) return `O preço de mercado ou o número de anúncios mudou em ${plural(total, "veículo", "veículos")} da garagem.`;
  return `${c.carro}: ${[c.mercado && `o preço de mercado ${oQueMudou(c.mercado, formatarEuros)}`, c.anuncios && `o número de anúncios ${oQueMudou(c.anuncios, formatarNumero)}`].filter(Boolean).join("; ")}.`;
}
const PRAZOS_CARRO = { iuc: "prestação do IUC até", inspecao: "inspeção até", seguro: "o seguro renova em" };
function lembrete({ carros, total }: Extract<Notificacao, { tipo: "garagem-lembrete" }>["dados"]) {
  const c = carros[0];
  return total > 1 || !c ? `Há ${plural(total, "prazo", "prazos")} perto: ${[...new Set(carros.map((x) => ({ iuc: "IUC", inspecao: "inspeção", seguro: "seguro" })[x.tipo]))].join(", ")}.` : `${c.carro}: ${PRAZOS_CARRO[c.tipo]} ${formatarData(c.dia)}.`;
}
function parados({ carros, total }: Extract<Notificacao, { tipo: "garagem-parado" }>["dados"]) {
  const c = carros[0];
  if (total > 1 || !c) return `${plural(total, "veículo chegou", "veículos chegaram")} hoje aos 30, 60 ou 90 dias no stand.`;
  return `${c.carro} está há ${c.dias} dias no stand.${c.mercado === null ? "" : ` Preço de mercado: ${formatarEuros(c.mercado)}.`}${c.precoComLucro === null ? "" : ` Preço que mantém o lucro: ${formatarEuros(c.precoComLucro)}.`}`;
}
function resumo({ zona, parados: p, acima, depressa }: Extract<Notificacao, { tipo: "resumo-semanal" }>["dados"]) {
  return [
    p.total && `${plural(p.total, "veículo", "veículos")} há 30 dias ou mais no stand.`, acima.total && `${plural(acima.total, "anunciado", "anunciados")} acima do preço de mercado.`,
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
  return { titulo: total === 1 ? "Mensagem nova" : `${total} mensagens novas`, texto: onde === "cliente" ? `De ${quem(n)}${nome && nome !== n.pessoa ? `, na conversa com ${nome}` : ""}.` : onde === "direta" ? `De ${quem(n)}.` : `${onde === "geral" ? "Em Toda a loja" : `No grupo ${nome ?? ""}`.trim()}. ${total === 1 ? "De" : "A última é de"} ${quem(n)}.` };
}
const NEGOCIO = { comprar: "compra", vender: "venda" };
/** Diz quem foi avisado. Quando respondem depende dos stands, por isso não se promete. */
function enviada({ stands, zonas, carro }: Extract<Notificacao, { tipo: "solicitacao-enviada" }>["dados"]): Pick<VistaAviso, "titulo" | "texto"> {
  const onde = zonas === null ? "de todo o país" : zonas.length > 3 ? `de ${zonas.length} distritos` : `de ${new Intl.ListFormat("pt-PT").format(zonas)}`;
  if (!stands) return { titulo: "Pedido aberto", texto: `Ainda não há stands ${onde} para avisar sobre ${carro}. O pedido fica aberto e chega aos que entrarem.` };
  return { titulo: "Stands avisados", texto: `Avisámos ${plural(stands, "stand", "stands")} ${onde} sobre o seu pedido: ${carro}. Quando um responder, avisamos aqui.` };
}
const TITULOS_FASE = { aceite: "Pedido recebido", avaliar: "Em avaliação", preparar: "Proposta a caminho", proposta: "Tem uma proposta", conversa: "Em conversa", confirmar: "Negócio feito?", feito: "Negócio feito", recusada: "Sem interesse", desistiu: "Um stand desistiu" };
/** O que se lê em cada aviso e para onde leva. */
function textosDe(n: Notificacao): Pick<VistaAviso, "titulo" | "texto" | "href"> {
  if (n.tipo === "avaliacao-pedida") return { titulo: "Avaliação pedida", texto: `${quem(n)} pediu a avaliação de ${n.dados.carro}.`, href: n.dados.caminho };
  if (n.tipo === "avaliacao-decidida") return { titulo: DECISOES[n.dados.decisao], texto: `${quem(n)} respondeu à sua consulta: ${n.dados.carro}.${n.dados.pontos?.length ? ` Para alterar: ${n.dados.pontos.map((p) => NOMES_PONTO[p]).join(", ")}.` : ""}`, href: n.dados.caminho };
  if (n.tipo === "alteracoes-aceites") return { titulo: "Alterações aceites", texto: `${quem(n)} aceitou as alterações que pediu em ${n.dados.carro}. A consulta ficou aprovada.`, href: n.dados.caminho };
  if (n.tipo === "processo-mudou") return { ...mudou(n), href: n.dados.caminho };
  if (n.tipo === "mensagem") return { ...mensagens(n), href: `/painel/chat?conversa=${n.dados.conversa}` };
  if (n.tipo === "garagem-valor") return { titulo: "Preço de mercado", texto: comValor(n.dados), href: naGaragem(n.dados.carros, n.dados.total) };
  if (n.tipo === "garagem-tendencia") return { titulo: "O mercado mudou", texto: tendencia(n.dados), href: naGaragem(n.dados.carros, n.dados.total) };
  if (n.tipo === "garagem-lembrete") return { titulo: "Lembrete", texto: lembrete(n.dados), href: naGaragem(n.dados.carros, n.dados.total) };
  if (n.tipo === "garagem-parado") return { titulo: "Veículos parados", texto: parados(n.dados), href: naGaragem(n.dados.carros, n.dados.total) };
  if (n.tipo === "stock-estado") return n.dados.estado === "concluido" ? { titulo: "Stock tratado", texto: `Os veículos de ${n.dados.ficheiro} já estão na garagem.`, href: GARAGEM } : { titulo: "Stock em tratamento", texto: `Estamos a tratar o ficheiro ${n.dados.ficheiro}.`, href: GARAGEM };
  if (n.tipo === "mercado-aviso") return { titulo: "Anúncios novos", texto: novos(n.dados), href: `/painel/mercado?aviso=${n.dados.aviso}` };
  if (n.tipo === "resumo-semanal") return { titulo: "Resumo da semana", texto: resumo(n.dados), href: "/painel/mercado" };
  if (n.tipo === "solicitacao-nova") return { titulo: "Solicitação nova", texto: `${n.dados.nome ?? "Um particular"}, de ${n.dados.concelho}, iniciou uma solicitação de ${NEGOCIO[n.dados.operacao]}: ${n.dados.carro}.${n.dados.prazo ? ` ${PRAZOS[n.dados.prazo]}.` : ""}`, href: linkSolicitacao(n.dados.solicitacao) };
  if (n.tipo === "solicitacao-enviada") return { ...enviada(n.dados), href: linkSolicitacao(n.dados.solicitacao) };
  if (n.tipo === "solicitacao-fase") return { titulo: TITULOS_FASE[n.dados.fase], texto: `${textoFase(n.loja ?? "", n.dados.fase)}: ${n.dados.operacao} ${n.dados.carro}.`, href: linkMeuPedido(n.dados.solicitacao) };
  if (n.tipo === "pedido-resposta") return { titulo: RESPOSTAS[n.dados.resposta].titulo, texto: `${RESPOSTAS[n.dados.resposta].texto}: ${n.dados.operacao} ${n.dados.carro}.`, href: n.dados.conversa ? `/painel/chat?conversa=${n.dados.conversa}` : "/painel/quadro" };
  if (n.tipo === "pedido-atribuido") return { titulo: "Pedido para tratar", texto: `${quem(n)} deu-lhe o pedido de um cliente de ${n.dados.concelho}: ${n.dados.operacao} ${n.dados.carro}.`, href: `/painel/quadro?pedido=${n.dados.solicitacao}` };
  if (n.tipo === "pedido-encerrado") return { titulo: "Pedido encerrado", texto: `O cliente encerrou o pedido: ${n.dados.operacao} ${n.dados.carro}. O contacto deixa de estar disponível.`, href: "/painel/quadro" };
  if (n.tipo === "solicitacao-pergunta") return { titulo: "Ainda tem interesse?", texto: `Pediu propostas há ${n.dados.dias} dias: ${n.dados.operacao} ${n.dados.carro}.`, href: linkSolicitacao(n.dados.solicitacao) };
  if (n.tipo === "pedido-cliente") return { titulo: "Pedido de um cliente", texto: `${quem(n)}, de ${n.dados.concelho}, quer ${n.dados.operacao} ${n.dados.carro}.${n.dados.semelhante ? ` Na garagem: ${n.dados.semelhante}.` : ""} Responder para ${n.dados.contacto}.`, href: `mailto:${n.dados.contacto}` };
  const funcao = n.dados.funcao;
  if (n.tipo === "convite-aceite") return { titulo: "Convite aceite", texto: `${quem(n)} entrou na loja como ${funcao}.`, href: "/painel/colaboradores" };
  return { titulo: `Agora é ${funcao}`, texto: `${quem(n)} mudou a sua função na loja ${n.loja ?? ""}`.trim() + ".", href: funcao === "gerente" ? "/painel/colaboradores" : "/painel" };
}
export const montarAviso = (n: Notificacao, agora: Date): VistaAviso => ({ id: n.id, tipo: n.tipo, sinal: sinalDe(n), ...textosDe(n), quando: formatarQuando(n.criadaEm, agora), porLer: !n.lida });
