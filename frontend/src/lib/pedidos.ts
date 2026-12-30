import type { Opcao, Tom } from "@/types/ecra.types";
import type { EntradaAvaliacao } from "@/types/avaliacao.types";
import type { Conta } from "@/types/conta.types";
import type { Colaborador } from "@/types/loja.types";
import type { Espera, LocalPedido, PedidoCliente, SimulacaoPedido, VistaPedido } from "@/types/pedido.types";
import { comAno, formatarEuros, formatarKm, formatarQuando, nomeModelo, plural } from "./formatar";
import { PRAZOS } from "./interesse";
import { caminhoDe } from "./percurso";
import { etiquetasDoCarro } from "./solicitacoes";

const APROXIMADO: Record<LocalPedido["precisao"], string | null> = { porta: null, rua: "O ponto no mapa é o da rua, e não o da porta.", postal: "O ponto no mapa é aproximado: é o do código postal.", zona: "O ponto no mapa é aproximado: é o da zona do código postal." };
const SO_CONCELHO = "Só se sabe o concelho: o ponto no mapa não é o da morada.";
/** Em que fase está, visto pela loja. O particular lê o mesmo, com outras palavras. */
const FASES: Partial<Record<PedidoCliente["estado"], string>> = { aceite: "Por avaliar", avaliar: "Em avaliação", preparar: "A preparar a proposta", proposta: "Proposta enviada", conversa: "Em conversa com o cliente", confirmar: "Negócio feito, por confirmar pelo cliente", feito: "Negócio feito", recusada: "O cliente não tem interesse", desistiu: "A loja deixou de tratar" };
const NIVEIS: Record<Espera["nivel"], Tom> = { recente: "bom", atencao: "atencao", urgente: "mau" };
export const textoEspera = (dias: number) => (dias ? `À espera há ${plural(dias, "dia", "dias")}` : "Chegou hoje");
function situacaoDe(p: PedidoCliente): VistaPedido["situacao"] {
  if (p.espera) return { nome: textoEspera(p.espera.dias), tom: NIVEIS[p.espera.nivel] };
  return { nome: p.grupo === "encerrada" ? "Encerrada pelo cliente" : p.grupo === "ignorada" ? "Não atendida" : FASES[p.estado] ?? "Concluída", tom: p.estado === "feito" ? "bom" : null };
}
export const montarPedido = (p: PedidoCliente, agora: Date): VistaPedido => ({
  id: p.id, marca: p.carro.marca, nome: comAno(nomeModelo(p.carro), p.carro), quer: p.operacao === "vender" ? "Quer vender" : "Quer comprar", cliente: p.nome, aberto: p.aberto,
  etiquetas: [...etiquetasDoCarro(p.carro), ...(p.prazo ? [PRAZOS[p.prazo]] : [])], onde: p.concelho.nome === p.concelho.zona ? p.concelho.nome : `${p.concelho.nome}, ${p.concelho.zona}`, aproximado: p.local ? APROXIMADO[p.local.precisao] : SO_CONCELHO,
  distancia: p.distancia ? `A ${formatarKm(p.distancia)}, em linha reta` : "Junto à loja", quando: formatarQuando(p.criadaEm, agora), ignorado: p.estado === "ignorada", semModelo: p.carro.modelo === null, situacao: situacaoDe(p), responsavel: p.atendimento ? p.atendimento.responsavel?.nome ?? "Sem ninguém a tratar" : null,
});
export const montarSimulacao = (s: SimulacaoPedido, p: PedidoCliente, agora: Date) => ({ id: s.id, numero: s.numero, valor: s.valor === null ? "Sem valor" : formatarEuros(s.valor), quando: formatarQuando(s.feitaEm, agora), href: avaliacaoPara(p, s.id) });

const outroLado = (p: Pick<PedidoCliente, "operacao">) => (p.operacao === "vender" ? "comprar" as const : "vender" as const);
/** Se o cliente vende, a loja compra. Sem consulta, abre o formulário já preenchido. */
export const avaliacaoPara = (p: PedidoCliente, consulta?: string) => `${caminhoDe(outroLado(p), "lojista")}?${consulta ? `passo=resultado&consulta=${consulta}` : `pedido=${p.id}`}`;
/** O carro do cliente, visto do lado da loja. O preço não vem no pedido: escreve-o quem trata dele. */
export const entradaPara = (p: PedidoCliente): EntradaAvaliacao => {
  const { anoMin, anoMax, kmMin, kmMax, ...carro } = p.carro;
  return { ...carro, operacao: outroLado(p), ...(anoMin && { anoMin }), ...(anoMax && { anoMax }), ...(kmMin !== null && { kmMin }), ...(kmMax !== null && { kmMax }), preco: null, reparacao: 0 };
};
/** Quem pode tratar de um pedido: primeiro a própria pessoa. Quem o trata agora fica na lista, mesmo que já não tenha acesso. */
export function opcoesPessoas(pessoas: Pick<Colaborador, "id" | "nome" | "suspenso">[], eu: Pick<Conta, "id" | "nome"> | null | undefined, atual: { id: string; nome: string } | null): Opcao[] {
  const outras = pessoas.filter((p) => !p.suspenso && p.id !== eu?.id).map((p) => ({ valor: p.id, rotulo: p.nome }));
  return [...(atual ? [] : [{ valor: "", rotulo: "Escolher" }]), ...(eu ? [{ valor: eu.id, rotulo: `Eu (${eu.nome})` }] : []), ...outras, ...(atual && atual.id !== eu?.id && !outras.some((o) => o.valor === atual.id) ? [{ valor: atual.id, rotulo: atual.nome }] : [])];
}
