import { z } from "zod";
import { ErroHttp } from "@/lib/http";
import type { RespostaErro } from "@/types/api.types";
import type { PedidoPartilha } from "@/types/partilha.types";
import { criarLimite } from "./limites";
import { criarPartilha, criarRelatorio, type PedidoRelatorio } from "./relatorio";

/** Só confere a forma e deixa de fora o que não conhece. Os valores de cada campo são validados pela API. */
const campos = <C extends string>(...nomes: C[]) => z.object(Object.fromEntries(nomes.map((n) => [n, z.unknown().optional()])) as Record<C, z.ZodOptional<z.ZodUnknown>>);
const consulta = z.uuid().optional();
const PEDIDO = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("avaliacao"), consulta, entrada: campos("operacao", "marca", "modelo", "ano", "km", "combustivel", "caixa", "preco", "reparacao"),
    contas: campos("perfil", "operacao", "objetivo", "objetivoEm", "reparacao", "preco", "desconto", "iva").extend({ mediana: z.number().positive().nullable() }).nullable(),
  }),
  z.object({ tipo: z.literal("comparacao"), consulta, modelos: z.array(campos("marca", "modelo", "ano", "combustivel", "caixa")).min(2).max(3) }),
]);
const PARTILHA = z.object({ pedido: PEDIDO });
/** "consulta": é a API que pede, para enviar o PDF por email, com a sessão de quem a fez. */
const RELATORIO = z.union([z.object({ consulta: z.uuid(), semContas: z.boolean().optional() }), z.object({ codigo: z.string().regex(/^[0-9a-f]{32}$/) }), PARTILHA]);
const TAMANHO = 10_000;
const ESTADOS: Partial<Record<string, number>> = { PEDIDO_INVALIDO: 400, SEM_SESSAO: 401, NAO_ENCONTRADO: 404, CONSULTA_CANCELADA: 409, CONSULTA_INDISPONIVEL: 409, DEMASIADOS_PEDIDOS: 429, API_INDISPONIVEL: 503, BANCO_INDISPONIVEL: 503 };

const falha = (estado: number, erro: RespostaErro["erro"]) => Response.json({ sucesso: false, erro }, { status: estado });

async function lerCorpo(req: Request): Promise<unknown> {
  // Só JSON: um formulário de outro site não consegue fazer pedidos em nome de quem tem sessão.
  if (!req.headers.get("content-type")?.startsWith("application/json")) return null;
  const texto = await req.text();
  try { return texto.length <= TAMANHO ? JSON.parse(texto) : null; } catch { return null; }
}

/** Lê o pedido, confere a forma e transforma qualquer falha na resposta de erro do site. */
const responder = <T>(esquema: z.ZodType, falhou: string, limite: (req: Request) => void, fazer: (pedido: T, cookie: string | null) => Promise<Response>) => async (req: Request): Promise<Response> => {
  const pedidoId = crypto.randomUUID();
  try {
    limite(req);
    const lido = esquema.safeParse(await lerCorpo(req));
    if (!lido.success) return falha(400, { codigo: "PEDIDO_INVALIDO", mensagem: "Não foi possível ler o pedido.", pedidoId });
    return await fazer(lido.data as T, req.headers.get("cookie"));
  } catch (e) {
    if (e instanceof ErroHttp) return falha(ESTADOS[e.codigo] ?? 500, { codigo: e.codigo, mensagem: e.message, pedidoId: e.pedidoId ?? pedidoId });
    console.error(pedidoId, e);
    return falha(500, { codigo: "ERRO_INTERNO", mensagem: falhou, pedidoId });
  }
};

export const responderPdf = responder<PedidoRelatorio>(RELATORIO, "Não foi possível criar o PDF.", criarLimite(60), async (pedido, cookie) => {
  const { nome, titulo, carro, dados } = await criarRelatorio(pedido, cookie);
  return new Response(new Uint8Array(dados), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${nome}"`, "cache-control": "private, no-store",
    "x-relatorio-nome": nome, "x-relatorio-titulo": encodeURIComponent(titulo), "x-relatorio-carro": encodeURIComponent(carro) } });
});

export const responderPartilha = responder<{ pedido: PedidoPartilha }>(PARTILHA, "Não foi possível criar o link.", criarLimite(30), async ({ pedido }, cookie) =>
  Response.json({ sucesso: true, dados: await criarPartilha(pedido, cookie) }, { status: 201 }));
