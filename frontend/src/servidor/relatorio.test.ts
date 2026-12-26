/** @jest-environment node */
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Avaliacao, EntradaAvaliacao } from "@/types/avaliacao.types";

const desenharPdf = jest.fn(async () => Buffer.from("%PDF"));
jest.mock("./pdf", () => ({ desenharPdf }));

const entrada: EntradaAvaliacao = { operacao: "vender", marca: "Citroën", modelo: "c3", ano: 2018, km: 85000, combustivel: null, caixa: null, preco: null, reparacao: 0 };
const avaliacao = {
  criterio: { anoMin: 2017, anoMax: 2019, kmMin: 60000, kmMax: 110000 }, parecidos: 9, precos: { baixo: 8000, mercado: 9000, alto: 10000, media: 9100 },
  analise: null, venda: null, faixas: [], porAno: [], porKm: [], veiculos: [], avisos: [],
} as unknown as Avaliacao;
const contas = { perfil: "lojista", operacao: "vender", objetivo: 1000, reparacao: 0, preco: 7000, iva: true, mediana: null };
const simulacao = { valor: 8500, rotulo: "Anuncie por", ganho: null, veredicto: null, contas: [], vendaAStand: null, avisos: [] };

let pasta = "", pedidos: { url: string; corpo: unknown; cookie?: string }[] = [], recusar = false;
beforeAll(() => { pasta = mkdtempSync(path.join(tmpdir(), "qc-")); process.env.PASTA_FICHEIROS = pasta; });
afterAll(() => rmSync(pasta, { recursive: true }));
beforeEach(() => {
  pedidos = []; recusar = false; desenharPdf.mockClear();
  global.fetch = jest.fn(async (url: string, o: RequestInit) => {
    pedidos.push({ url, corpo: o.body ? JSON.parse(String(o.body)) : null, cookie: (o.headers as Record<string, string>).cookie });
    if (recusar) return Response.json({ sucesso: false, erro: { codigo: "PEDIDO_INVALIDO", mensagem: "O ano não é válido.", pedidoId: "x" } });
    return Response.json({ sucesso: true, dados: url.includes("/conta/consultas/") ? { tipo: "avaliacao", id: "x", feitaEm: "2026-11-02T10:00:00.000Z", entrada, contas: null, visto: { avaliacao: { ...avaliacao, precos: { ...avaliacao.precos!, mercado: 7777 } }, simulacao: null } } : url.endsWith("/conta") ? { nome: "Ana Silva", stand: null } : url.endsWith("/simulacoes") ? simulacao : avaliacao });
  }) as unknown as typeof fetch;
});
const enviar = async (qual: "responderPdf" | "responderPartilha", corpo: unknown, cabecalhos: Record<string, string> = {}) =>
  (await import("./resposta"))[qual](new Request("http://site/x", { method: "POST", headers: { "content-type": "application/json", ...cabecalhos }, body: JSON.stringify(corpo) }));

test("faz o PDF, guarda-o na pasta e reutiliza-o no mesmo dia", async () => {
  const r = await enviar("responderPdf", { pedido: { tipo: "avaliacao", entrada, contas: null } });
  expect([r.status, r.headers.get("content-type"), r.headers.get("content-disposition")]).toEqual([200, "application/pdf", 'attachment; filename="quantocusta-citroen-c3-de-2018-85-000-km.pdf"']);
  await enviar("responderPdf", { pedido: { tipo: "avaliacao", entrada, contas: null } });
  expect(desenharPdf).toHaveBeenCalledTimes(1);
  expect(readdirSync(pasta).filter((f) => f.endsWith(".pdf"))).toHaveLength(1);
});
test("ignora resultados e campos inventados pelo navegador, e refaz as contas", async () => {
  const r = await enviar("responderPartilha", { pedido: { tipo: "avaliacao", entrada: { ...entrada, truque: 1 }, contas, resultado: { valor: 1 } } }, { cookie: "s=1" });
  const { codigo } = (await r.json()).dados;
  expect(r.status).toBe(201);
  expect(pedidos.find((p) => p.url.endsWith("/avaliacoes"))?.corpo).toEqual(entrada);
  expect(pedidos.find((p) => p.url.endsWith("/simulacoes"))?.corpo).toMatchObject({ mediana: 9000, preco: 7000 });
  const { lerPartilha } = await import("./relatorio");
  const p = await lerPartilha(codigo);
  expect([p?.autor, p?.resultado.tipo === "avaliacao" && p.resultado.simulacao?.valor]).toEqual(["Ana", 8500]);
  expect(JSON.stringify(p)).not.toMatch(/truque|Silva/);
});
test("de uma consulta já feita, usa os preços guardados nesse dia", async () => {
  const consulta = "7f1f9a52-6a1c-4c0e-9a59-0d4a3ce0b111";
  const { codigo } = (await (await enviar("responderPartilha", { pedido: { tipo: "avaliacao", consulta, entrada: { ...entrada, ano: 1999 }, contas: null } }, { cookie: "s=1" })).json()).dados;
  expect(pedidos.map((p) => p.url.split("/api")[1])).toEqual(expect.arrayContaining([`/conta/consultas/${consulta}`]));
  expect(pedidos.some((p) => p.url.endsWith("/avaliacoes"))).toBe(false);
  const p = await (await import("./relatorio")).lerPartilha(codigo);
  expect([p?.precosDe, p?.resultado.tipo === "avaliacao" && p.resultado.avaliacao.precos?.mercado, p?.pedido.tipo === "avaliacao" && p.pedido.entrada.ano]).toEqual(["2026-11-02T10:00:00.000Z", 7777, 2018]);
  // Quem recebe o link não precisa de saber qual foi a consulta.
  expect(JSON.stringify(p)).not.toContain(consulta);
  await enviar("responderPdf", { codigo });
  expect(desenharPdf).toHaveBeenLastCalledWith(expect.anything(), "Ana", "2026-11-02T10:00:00.000Z");
});
test("um link fora do prazo, desconhecido ou estranho não abre nada", async () => {
  const { dados } = await (await enviar("responderPartilha", { pedido: { tipo: "avaliacao", entrada, contas: null } })).json();
  const { lerPartilha } = await import("./relatorio");
  expect(await lerPartilha("../../segredo")).toBeNull();
  expect(await lerPartilha("0".repeat(32))).toBeNull();
  expect((await enviar("responderPdf", { codigo: "0".repeat(32) })).status).toBe(404);
  const agora = jest.spyOn(Date, "now").mockReturnValue(Date.parse(dados.expiraEm) + 1);
  expect(await lerPartilha(dados.codigo)).toBeNull();
  agora.mockRestore();
  expect(readdirSync(pasta)).not.toContain(`partilha-${dados.codigo}.json`);
});
test("recusa pedidos sem forma e passa o erro da API tal como veio", async () => {
  expect((await enviar("responderPdf", { pedido: { tipo: "outro" } })).status).toBe(400);
  expect((await enviar("responderPartilha", { pedido: { tipo: "avaliacao", entrada, contas: null } }, { "content-type": "text/plain" })).status).toBe(400);
  recusar = true;
  const r = await enviar("responderPdf", { pedido: { tipo: "avaliacao", entrada: { ...entrada, ano: 1 }, contas: null } });
  expect([r.status, (await r.json()).erro.mensagem]).toEqual([400, "O ano não é válido."]);
});
test("a API pede o PDF só com o número da consulta, e sem sessão não o recebe", async () => {
  const consulta = "7f1f9a52-6a1c-4c0e-9a59-0d4a3ce0b111", r = await enviar("responderPdf", { consulta }, { cookie: "sessao=1" });
  expect([r.status, r.headers.get("x-relatorio-nome"), decodeURIComponent(r.headers.get("x-relatorio-titulo")!), decodeURIComponent(r.headers.get("x-relatorio-carro")!)]).toEqual([200, "quantocusta-citroen-c3-de-2018-85-000-km.pdf", "Quanto vale este carro", expect.stringContaining("Citroën C3")]);
  expect(pedidos.some((p) => p.url.endsWith("/avaliacoes"))).toBe(false);
  expect(pedidos.every((p) => p.cookie === "sessao=1")).toBe(true);
  global.fetch = jest.fn(async () => Response.json({ sucesso: false, erro: { codigo: "SEM_SESSAO", mensagem: "Entre na sua conta.", pedidoId: "x" } })) as unknown as typeof fetch;
  expect((await enviar("responderPdf", { consulta })).status).toBe(401);
});
