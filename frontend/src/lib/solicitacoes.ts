import type { EntradaAvaliacao } from "@/types/avaliacao.types";
import type { Prazo } from "@/types/consulta.types";
import type { Conta } from "@/types/conta.types";
import type { CarroPedido, EstadoSolicitacao, CartaoPedido, ColunaPedidos, FaseAtendimento, Onde, RespostaCliente, RespostaStand, Solicitacao, VistaCartaoPedido, VistaResposta, VistaSolicitacao } from "@/types/solicitacao.types";
import type { Opcao, Tom } from "@/types/ecra.types";
import { caminhoDe } from "./percurso";
import { capitalizar, comAno, formatarData, formatarQuando, nomeModelo, plural, textoKm } from "./formatar";
import { precoDaProposta } from "./preco";
import type { Operacao } from "@/types/simulacao.types";
import { PRAZOS } from "./interesse";

export const MINHAS_SOLICITACOES = "/painel/mercado?ver=solicitacoes";
export const linkSolicitacao = (id: string) => `${MINHAS_SOLICITACOES}&pedido=${id}`;

/** O cartão no quadro da pessoa: um separador das Consultas, porque cada pedido nasce de uma. */
export const MEUS_PEDIDOS = "/painel/consultas?aba=pedidos";
export const linkMeuPedido = (id: string) => `${MEUS_PEDIDOS}&pedido=${id}`;
/** O mesmo pedido, aberto por quem o trata na loja. */
export const linkPedidoStand = (id: string) => `/painel/quadro?pedido=${id}`;

const ESTADOS: Record<EstadoSolicitacao, { nome: string; tom: Tom | null }> = { aberta: { nome: "Aberta", tom: "bom" }, pausada: { nome: "Pausada", tom: "atencao" }, encerrada: { nome: "Encerrada", tom: "mau" } };
const listar = (nomes: string[]) => new Intl.ListFormat("pt-PT").format(nomes);
export const textoZonas = (zonas: string[] | null) => (zonas === null ? "Portugal inteiro" : listar(zonas));
export const opcoesOnde = (zona: string): Opcao<Onde>[] => [{ valor: "sua", rotulo: zona }, { valor: "escolher", rotulo: "Escolher distritos" }, { valor: "todas", rotulo: "Portugal inteiro" }];
/** Undefined enquanto falta escolher. Null é Portugal inteiro. */
export const zonasDe = (onde: Onde, sua: string, escolhidas: string[]): string[] | null | undefined => (onde === "todas" ? null : onde === "sua" ? [sua] : escolhidas.length ? escolhidas : undefined);
export const textoAlcance = (n: number) => (n ? `Chega hoje a ${plural(n, "stand", "stands")}.` : "Ainda não há stands nesta zona. O pedido fica aberto e chega aos que entrarem.");

/** O que os stands veem, e só isto. O preço e a morada não estão aqui porque não seguem. */
export const dadosQueSeguem = (conta: Conta, e: Pick<EntradaAvaliacao, "marca" | "modelo" | "ano" | "anoMin" | "anoMax" | "km" | "kmMin" | "kmMax" | "operacao">, prazo: Prazo | null | undefined) => [
  { rotulo: "Veículo", valor: [comAno(nomeModelo(e), e), textoKm(e)].filter(Boolean).join(", ") }, { rotulo: "Pedido", valor: [capitalizar(e.operacao), prazo && PRAZOS[prazo].toLowerCase()].filter(Boolean).join(", ") }, { rotulo: "Concelho", valor: conta.morada.concelho.nome },
];

/** O que distingue o veículo, em etiquetas curtas. */
export const etiquetasDoCarro = (c: CarroPedido) => [textoKm(c), c.combustivel && capitalizar(c.combustivel), c.caixa && capitalizar(c.caixa)].filter((t): t is string => !!t);
const FASES: Record<FaseAtendimento, { nome: string; tom: Tom | null }> = { aceite: { nome: "Recebeu a sua solicitação", tom: null }, avaliar: { nome: "Está a avaliar", tom: "atencao" }, preparar: { nome: "Está a preparar a proposta", tom: "atencao" }, proposta: { nome: "Enviou uma proposta", tom: "bom" }, conversa: { nome: "Está a falar consigo", tom: "bom" }, confirmar: { nome: "Deu o negócio como feito", tom: "atencao" }, feito: { nome: "Negócio feito", tom: "bom" }, recusada: { nome: "Sem interesse da sua parte", tom: null }, desistiu: { nome: "Deixou de tratar este pedido", tom: "mau" } };
/** O que a pessoa pode responder em cada fase. */
const DIZER: Partial<Record<FaseAtendimento, RespostaCliente[]>> = { proposta: ["falar", "recusar"], conversa: ["recusar"], confirmar: ["confirmar", "ainda-nao"] };
const montarResposta = (r: RespostaStand, encerrada: boolean, agora: Date): VistaResposta => ({
  id: r.id, stand: r.stand, concelho: r.concelho, fase: FASES[r.fase], quando: formatarQuando(r.desde, agora), podeDizer: encerrada ? [] : DIZER[r.fase] ?? [], conversa: r.conversa,
  proposta: r.proposta && { href: `/proposta/${r.proposta.codigo}`, preco: precoDaProposta(r.proposta), validade: `Válida até ${formatarData(r.proposta.validaAte)}` },
});
const linkConsulta = (s: Pick<Solicitacao, "operacao" | "consulta">) => `${caminhoDe(s.operacao, "particular")}?passo=resultado&consulta=${s.consulta}`;
const textoStands = (n: number) => (n ? `Chegou a ${plural(n, "stand", "stands")}` : "Ainda sem stands na zona");

export const COLUNAS: Record<ColunaPedidos, { nome: string; vazia: string }> = {
  espera: { nome: "À espera de stands", vazia: "Nenhum pedido à espera." }, avaliacao: { nome: "Em avaliação", vazia: "Nenhum stand está a avaliar." }, proposta: { nome: "Proposta recebida", vazia: "Nenhuma proposta por responder." },
  conversa: { nome: "Em conversa", vazia: "Não está a falar com nenhum stand." }, terminados: { nome: "Terminados", vazia: "Ainda não há pedidos terminados." },
};
const FALTA: Partial<Record<FaseAtendimento, string>> = { proposta: "Falta a sua resposta", confirmar: "Falta confirmar o negócio" };
export const montarCartaoPedido = ({ id, solicitacao: s, resposta, desde }: CartaoPedido, agora: Date): VistaCartaoPedido => ({
  id, solicitacao: s.id, numero: s.numero, operacao: s.operacao, nome: comAno(nomeModelo(s.carro), s.carro), consulta: linkConsulta(s), encerrada: s.estado === "encerrada", estado: ESTADOS[s.estado],
  resposta: resposta && montarResposta(resposta, s.estado === "encerrada", agora), falta: s.estado !== "encerrada" && resposta ? FALTA[resposta.fase] ?? null : null, espera: textoStands(s.stands), quando: formatarQuando(desde, agora),
});
/** O que a pessoa diz a um stand quando quer falar da proposta, se não escrever outra coisa. */
export const primeiraMensagem = ({ nome, operacao }: { nome: string; operacao: Operacao }) => `Olá! Recebi a proposta do vosso stand para o meu pedido de ${operacao === "comprar" ? "compra" : "venda"}: ${nome}. Gostaria de falar sobre ela.`;
/** Muitos já têm "Stand" no nome: não se diz duas vezes. */
export const oStand = (nome: string) => (/^stand\b/i.test(nome) ? `O ${nome}` : `O stand ${nome}`);
/** O mesmo, numa frase com o nome do stand: para as notificações. */
export const textoFase = (stand: string, fase: FaseAtendimento) => `${oStand(stand)} ${FASES[fase].nome.charAt(0).toLowerCase()}${FASES[fase].nome.slice(1)}`;
export const montarSolicitacao = (s: Solicitacao, agora: Date): VistaSolicitacao => ({
  id: s.id, operacao: s.operacao, marca: s.carro.marca, nome: comAno(nomeModelo(s.carro), s.carro), estado: ESTADOS[s.estado], encerrada: s.estado === "encerrada", perguntar: s.perguntar,
  etiquetas: [capitalizar(s.operacao), ...etiquetasDoCarro(s.carro), ...(s.prazo ? [PRAZOS[s.prazo]] : []), textoZonas(s.zonas)],
  stands: textoStands(s.stands),
  respostas: s.respostas.map((r) => montarResposta(r, s.estado === "encerrada", agora)),
  quando: `Pedida: ${formatarQuando(s.criadaEm, agora)}${s.estado === "aberta" ? "" : ` · ${ESTADOS[s.estado].nome}: ${formatarQuando(s.mudouEm, agora)}`}`,
  consulta: linkConsulta(s), mudarPara: s.estado === "aberta" ? "pausada" : s.estado === "pausada" ? "aberta" : null,
});
