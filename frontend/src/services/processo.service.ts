import { enviar, pedir, pedirPagina } from "@/lib/http";
import type { PedidoProposta, Proposta } from "@/types/proposta.types";
import type { Cartao, ContasRefeitas, CorrecaoContas, DetalheProcesso, PedidoAcao, PedidoQuadro, Preco, PrecosVistos, QuadroLoja } from "@/types/processo.types";

const caminho = (id: string) => `/processos/${encodeURIComponent(id)}`;
/** Uma coluna do quadro. O vendedor só recebe as suas, peça o que pedir. */
export const obterColuna = (p: { coluna: string; pessoa: string; dias: number; quantos: number }, signal?: AbortSignal) => pedirPagina<Cartao>("/processos", p, signal);
export const obterProcesso = (id: string, signal?: AbortSignal) => pedir<DetalheProcesso>(caminho(id), { signal });
/** As contas com outros valores, sem gravar nada. */
export const experimentarContas = (id: string, contas: CorrecaoContas, signal?: AbortSignal) => enviar<ContasRefeitas>(`${caminho(id)}/contas`, contas, signal);
/** O que um preço dá à loja, com as contas de agora ou com outras. Também não grava nada. */
export const experimentarPreco = (id: string, pedido: { preco: Preco; contas: CorrecaoContas | null; proposta?: boolean }, signal?: AbortSignal) => enviar<PrecosVistos>(`${caminho(id)}/preco`, pedido, signal);
export const agirNoProcesso = (id: string, pedido: PedidoAcao) => enviar<DetalheProcesso>(`${caminho(id)}/acoes`, pedido);
/** As propostas ao cliente que saíram desta consulta, da mais recente para a mais antiga. Todas respondem com a lista inteira. */
export const obterPropostas = (id: string, signal?: AbortSignal) => pedir<Proposta[]>(`${caminho(id)}/propostas`, { signal });
export const criarProposta = (id: string, proposta: PedidoProposta) => enviar<Proposta[]>(`${caminho(id)}/propostas`, proposta);
export const desativarProposta = (id: string, proposta: string) => pedir<Proposta[]>(`${caminho(id)}/propostas/${encodeURIComponent(proposta)}`, { method: "DELETE" });
/** As colunas da loja, também as de origem que ela deixou de usar. */
export const obterQuadro = (signal?: AbortSignal) => pedir<QuadroLoja>("/loja/quadro", { signal });
export const gravarQuadro = (quadro: PedidoQuadro) => enviar<QuadroLoja>("/loja/quadro", quadro, undefined, "PUT");
