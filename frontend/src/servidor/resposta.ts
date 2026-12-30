import { z } from "zod";
import { ErroHttp } from "@/lib/http";
import type { RespostaErro } from "@/types/api.types";
import type { PedidoPartilha } from "@/types/partilha.types";
import { criarLimite } from "./limites";
import { criarPartilha, criarRelatorio, type PedidoRelatorio, type Quem } from "./relatorio";

/** Só confere a forma e deixa de fora o que não conhece. Os valores de cada campo são validados pela API. */
const campos = <C extends string>(...nomes: C[]) => z.object(Object.fromEntries(nomes.map((n) => [n, z.unknown().optional()])) as Record<C, z.ZodOptional<z.ZodUnknown>>);
const consulta = z.uuid().optional(), LIMITES = ["anoMin", "anoMax", "kmMin", "kmMax"] as const;
const PEDIDO = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("avaliacao"), consulta, entrada: campos("operacao", "marca", "modelo", "ano", "km", "combustivel", "caixa", "preco", "reparacao", "precoMin", "precoMax", ...LIMITES),
    contas: campos("perfil", "operacao", "objetivo", "objetivoEm", "reparacao", "preco", "desconto", "iva").extend({ mediana: z.number().positive().nullable() }).nullable(),
    ferramenta: z.literal("calculadora").optional(), anuncio: z.string().max(1000).optional(),
  }),
  z.object({ tipo: z.literal("comparacao"), consulta, modelos: z.array(campos("marca", "modelo", "ano", "km", "combustivel", "caixa", ...LIMITES)).min(2).max(3) }),
]);
const PARTILHA = z.object({ pedido: PEDIDO });
/** "consulta": é a API que pede, para enviar o PDF por email ou no chat, em nome de quem a fez. */
const RELATORIO = z.union([z.object({ consulta: z.uuid(), semContas: z.boolean().optional() }), z.object({ codigo: z.string().regex(/^[0-9a-f]{32}$/) }), z.object({ proposta: z.string().regex(/^[0-9a-f]{32}$/) }), z.object({ viatura: z.uuid() }), PARTILHA]);
const TAMANHO = 10_000;
const ESTADOS: Partial<Record<string, number>> = { PEDIDO_INVALIDO: 400, SEM_SESSAO: 401, SEM_PERMISSAO: 403, NAO_ENCONTRADO: 404, CONSULTA_CANCELADA: 409, CONSULTA_INDISPONIVEL: 409, DEMASIADOS_PEDIDOS: 429, API_INDISPONIVEL: 503, BANCO_INDISPONIVEL: 503 };

const falha = (estado: number, erro: RespostaErro["erro"]) => Response.json({ sucesso: false, erro }, { status: estado });

async function lerCorpo(req: Request): Promise<unknown> {
  // Só JSON: um formulário de outro site não consegue fazer pedidos em nome de quem tem sessão.
  if (!req.headers.get("content-type")?.startsWith("application/json")) return null;
  const texto = await req.text();
  try { return texto.length <= TAMANHO ? JSON.parse(texto) : null; } catch { return null; }
}

/** Lê o pedido, confere a forma e transforma qualquer falha na resposta de erro do site. */
const responder = <T>(esquema: z.ZodType, falhou: string, limite: (req: Request, pedido: T) => void, fazer: (pedido: T, quem: Quem) => Promise<Response>) => async (req: Request): Promise<Response> => {
  const pedidoId = crypto.randomUUID();
  try {
    const lido = esquema.safeParse(await lerCorpo(req));
    if (!lido.success) return falha(400, { codigo: "PEDIDO_INVALIDO", mensagem: "Não foi possível ler o pedido.", pedidoId });
    const pedido = lido.data as T;
    limite(req, pedido);
    return await fazer(pedido, { cookie: req.headers.get("cookie") ?? undefined, bilhete: req.headers.get("x-bilhete") ?? undefined });
  } catch (e) {
    if (e instanceof ErroHttp) return falha(ESTADOS[e.codigo] ?? 500, { codigo: e.codigo, mensagem: e.message, pedidoId: e.pedidoId ?? pedidoId });
    console.error(pedidoId, e);
    return falha(500, { codigo: "ERRO_INTERNO", mensagem: falhou, pedidoId });
  }
};

const limitePdf = criarLimite(60);
/** Os PDF da fila vêm todos do mesmo endereço, e não podem gastar o limite uns dos outros. Só abrem com um bilhete que a API confirma, e por isso só vale para uma consulta guardada. */
const limitarPdf = (req: Request, pedido: PedidoRelatorio) => { if (!("consulta" in pedido && req.headers.has("x-bilhete"))) limitePdf(req); };

export const responderPdf = responder<PedidoRelatorio>(RELATORIO, "Não foi possível criar o PDF.", limitarPdf, async (pedido, quem) => {
  const { nome, titulo, carro, dados } = await criarRelatorio(pedido, quem);
  return new Response(new Uint8Array(dados), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${nome}"`, "cache-control": "private, no-store",
    "x-relatorio-nome": nome, "x-relatorio-titulo": encodeURIComponent(titulo), "x-relatorio-carro": encodeURIComponent(carro) } });
});

export const responderPartilha = responder<{ pedido: PedidoPartilha }>(PARTILHA, "Não foi possível criar o link.", criarLimite(30), async ({ pedido }, quem) =>
  Response.json({ sucesso: true, dados: await criarPartilha(pedido, quem) }, { status: 201 }));
