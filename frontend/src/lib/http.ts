import type { CampoInvalido, CodigoErro, DetalheErro, Resposta, RespostaSucesso } from "@/types/api.types";

export class ErroHttp extends Error {
  constructor(
    readonly codigo: CodigoErro,
    mensagem: string,
    readonly pedidoId?: string,
    readonly campos: CampoInvalido[] = [],
    readonly detalhe: DetalheErro = {},
  ) {
    super(mensagem);
  }
}

const semApi = () => new ErroHttp("API_INDISPONIVEL", "Não foi possível contactar o servidor.");

/** Faz o pedido. Qualquer falha sai como ErroHttp. */
export async function pedirComMeta<T>(caminho: string, opcoes?: RequestInit): Promise<RespostaSucesso<T>> {
  let corpo: Resposta<T>;
  try {
    corpo = await (await fetch(`/api${caminho}`, opcoes)).json();
  } catch (e) {
    // Um pedido cancelado não é uma falha da API.
    if (opcoes?.signal?.aborted) throw e;
    throw semApi();
  }
  if (corpo?.sucesso === true) return corpo;
  if (corpo?.sucesso === false) throw new ErroHttp(corpo.erro.codigo, corpo.erro.mensagem, corpo.erro.pedidoId, corpo.erro.campos, corpo.erro);
  throw semApi();
}

export const pedir = async <T>(caminho: string, opcoes?: RequestInit) => (await pedirComMeta<T>(caminho, opcoes)).dados;

/** Uma página de uma lista, com o total de linhas. */
export interface PaginaDe<T> { itens: T[]; total: number; paginas: number }
export async function pedirPagina<T>(caminho: string, parametros: object, signal?: AbortSignal): Promise<PaginaDe<T>> {
  const { dados, meta } = await pedirComMeta<T[]>(comParametros(caminho, parametros), { signal });
  return { itens: dados, total: Number(meta?.total ?? dados.length), paginas: Number(meta?.paginas ?? 1) };
}

export const enviar = <T>(caminho: string, corpo: unknown, signal?: AbortSignal, method = "POST") =>
  pedir<T>(caminho, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(corpo), signal });

/** Pedidos ao servidor do próprio site, que faz os PDF e os links. */
export async function enviarAoSite(caminho: string, corpo: unknown, signal?: AbortSignal): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(caminho, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo), signal });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw semApi();
  }
  if (r.ok) return r;
  const lido: Resposta<never> | null = await r.json().catch(() => null);
  throw lido?.sucesso === false ? new ErroHttp(lido.erro.codigo, lido.erro.mensagem, lido.erro.pedidoId) : semApi();
}

/** Junta os parâmetros ao caminho e deixa de fora os vazios. */
export function comParametros(caminho: string, parametros: object): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(parametros)) if (v !== null && v !== undefined && v !== "") p.set(k, String(v));
  return `${caminho}?${p}`;
}
