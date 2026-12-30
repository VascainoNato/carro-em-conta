/** @jest-environment node */
import { mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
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
const simulacao = { valor: 8500, rotulo: "Preço a anunciar", ganho: null, veredicto: null, contas: [], vendaAStand: null, avisos: [] };

let pasta = "", pedidos: { url: string; corpo: unknown; cookie?: string; bilhete?: string }[] = [], recusar = false, ativos = true, suspensos = false, feitas: object | null = null, guardada: { entrada: object; intervalo: object | null } = { entrada, intervalo: null };
beforeAll(() => { pasta = mkdtempSync(path.join(tmpdir(), "qc-")); process.env.PASTA_FICHEIROS = pasta; });
afterAll(() => rmSync(pasta, { recursive: true }));
beforeEach(() => {
  pedidos = []; recusar = false; ativos = true; suspensos = false; feitas = null; guardada = { entrada, intervalo: null }; desenharPdf.mockClear();
  global.fetch = jest.fn(async (url: string, o: RequestInit) => {
    pedidos.push({ url, corpo: o.body ? JSON.parse(String(o.body)) : null, cookie: (o.headers as Record<string, string>).cookie, bilhete: (o.headers as Record<string, string>)["x-bilhete"] });
    if (recusar) return Response.json({ sucesso: false, erro: { codigo: "PEDIDO_INVALIDO", mensagem: "O ano não é válido.", pedidoId: "x" } });
    if (url.endsWith("/partilhas/ativas")) return Response.json({ sucesso: true, dados: ativos && !suspensos ? JSON.parse(String(o.body)).codigos : [], meta: { suspensos: suspensos ? JSON.parse(String(o.body)).codigos : [] } });
    return Response.json({ sucesso: true, dados: url.includes("/conta/consultas/") ? { tipo: "avaliacao", id: "x", numero: "TA-7K4M-92QX", nome: "Cliente João", feitaEm: "2026-11-02T10:00:00.000Z", entrada: guardada.entrada, contas: feitas, visto: { avaliacao: { ...avaliacao, ...(guardada.intervalo && { intervalo: guardada.intervalo }), precos: { ...avaliacao.precos!, mercado: 7777 } }, simulacao: null } } : url.endsWith("/conta") ? { nome: "Ana Silva", stand: null } : url.endsWith("/simulacoes") ? simulacao : avaliacao });
  }) as unknown as typeof fetch;
});
const enviar = async (qual: "responderPdf" | "responderPartilha", corpo: unknown, cabecalhos: Record<string, string> = {}) =>
  (await import("./resposta"))[qual](new Request("http://site/x", { method: "POST", headers: { "content-type": "application/json", ...cabecalhos }, body: JSON.stringify(corpo) }));

test("faz o PDF, guarda-o na pasta e reutiliza-o no mesmo dia", async () => {
  const r = await enviar("responderPdf", { pedido: { tipo: "avaliacao", entrada, contas: null } });
  expect([r.status, r.headers.get("content-type"), r.headers.get("content-disposition")]).toEqual([200, "application/pdf", 'attachment; filename="tabelauto-citroen-c3-de-2018-85-000-km.pdf"']);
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
  expect(desenharPdf).toHaveBeenLastCalledWith(expect.anything(), "Ana", "2026-11-02T10:00:00.000Z", "TA-7K4M-92QX");
  // O link fica preso à consulta, e o nome que a pessoa lhe deu não sai.
  expect(pedidos.find((x) => x.url.endsWith("/conta/partilhas"))?.corpo).toMatchObject({ consulta }); expect(JSON.stringify(p)).not.toContain("João");
});
test("em “só o preço de mercado”, o intervalo que a pessoa pretende não sai da consulta guardada", async () => {
  const consulta = "7f1f9a52-6a1c-4c0e-9a59-0d4a3ce0b112", pretende = { precoMin: 8123, precoMax: 9456 };
  guardada = { entrada: { ...entrada, ...pretende }, intervalo: { codigo: "dificil", mensagem: "O seu intervalo está acima do mercado", diferenca: -1, dentro: 2 } };
  const ler = async (doPedido: object) => JSON.stringify(await (await import("./relatorio")).lerPartilha((await (await enviar("responderPartilha", { pedido: { tipo: "avaliacao", consulta, entrada: { ...entrada, ...doPedido }, contas: null } }, { cookie: "s=1" })).json()).dados.codigo));
  expect(await ler({})).not.toMatch(/8123|9456|O seu intervalo/);
  expect(await ler(pretende)).toMatch(/8123.*O seu intervalo/);
});
test("os intervalos do pedido chegam à API", async () => {
  const comIntervalo = { ...entrada, modelo: null, ano: null, anoMin: 2015, anoMax: 2020, km: null, kmMin: 0, kmMax: 90000, precoMin: 1, precoMax: 2 };
  await enviar("responderPdf", { pedido: { tipo: "avaliacao", entrada: comIntervalo, contas: null } });
  expect(pedidos.find((p) => p.url.endsWith("/avaliacoes"))?.corpo).toEqual(comIntervalo);
  const modelos = [{ marca: "BMW", modelo: null, ano: null, anoMin: 2015, combustivel: null }, { marca: "BMW", modelo: "x1", km: 5, combustivel: null }];
  await enviar("responderPdf", { pedido: { tipo: "comparacao", modelos } });
  expect(pedidos.find((p) => p.url.endsWith("/comparacoes"))?.corpo).toEqual({ modelos });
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
  expect([r.status, r.headers.get("x-relatorio-nome"), decodeURIComponent(r.headers.get("x-relatorio-titulo")!), decodeURIComponent(r.headers.get("x-relatorio-carro")!)]).toEqual([200, "tabelauto-citroen-c3-de-2018-85-000-km.pdf", "Quanto vale este veículo", expect.stringContaining("Citroën C3")]);
  expect(pedidos.some((p) => p.url.endsWith("/avaliacoes"))).toBe(false);
  expect(pedidos.every((p) => p.cookie === "sessao=1")).toBe(true);
  global.fetch = jest.fn(async () => Response.json({ sucesso: false, erro: { codigo: "SEM_SESSAO", mensagem: "Entre na sua conta.", pedidoId: "x" } })) as unknown as typeof fetch;
  expect((await enviar("responderPdf", { consulta })).status).toBe(401);
});

test("a fila pede o PDF com um bilhete, sem sessão e sem gastar o limite dos outros", async () => {
  const consulta = "7f1f9a52-6a1c-4c0e-9a59-0d4a3ce0b111";
  expect((await enviar("responderPdf", { consulta }, { "x-bilhete": "abc" })).status).toBe(200);
  expect(pedidos.map((p) => [new URL(p.url).pathname, p.bilhete, p.cookie]).sort()).toEqual([["/api/conta", "abc", undefined], [`/api/conta/consultas/${consulta}`, "abc", undefined], [`/api/conta/consultas/${consulta}`, "abc", undefined]]);
  process.env.PROXY_INDICA_IP = "sim";
  try {
    const de = (ip: string, corpo: unknown, bilhete = "abc") => enviar("responderPdf", corpo, { "x-forwarded-for": ip, "x-bilhete": bilhete });
    for (let i = 0; i < 65; i++) expect((await de("10.0.0.1", { consulta })).status).toBe(200);
    // O bilhete só isenta o pedido de uma consulta guardada: qualquer outro PDF conta sempre.
    const outros = []; for (let i = 0; i < 61; i++) outros.push((await de("10.0.0.2", { pedido: { tipo: "avaliacao", entrada, contas: null } })).status);
    expect([outros.slice(0, 60).every((x) => x === 200), outros[60]]).toEqual([true, 429]);
  } finally { delete process.env.PROXY_INDICA_IP; }
});

test("um link com dono fica registado na conta e deixa de abrir quando ele o desativa", async () => {
  const { lerPartilha } = await import("./relatorio");
  const { codigo } = (await (await enviar("responderPartilha", { pedido: { tipo: "avaliacao", entrada, contas: null } }, { cookie: "s=1" })).json()).dados;
  expect(pedidos.find((p) => p.url.endsWith("/conta/partilhas"))).toMatchObject({ corpo: { codigo, titulo: expect.stringContaining("Citroën C3") }, cookie: "s=1" });
  expect(await lerPartilha(codigo)).not.toBeNull();
  ativos = false;
  expect(await lerPartilha(codigo)).toBeNull();
  expect((await enviar("responderPdf", { codigo })).status).toBe(404);
  // Sem conta não há dono a quem perguntar: vale só o prazo.
  const { codigo: anonimo } = (await (await enviar("responderPartilha", { pedido: { tipo: "avaliacao", entrada, contas: null } })).json()).dados;
  expect(await lerPartilha(anonimo)).not.toBeNull();
});
test("o PDF só leva o número se as contas forem as que ficaram guardadas", async () => {
  const consulta = "7f1f9a52-6a1c-4c0e-9a59-0d4a3ce0b111", doLojista = { operacao: "vender", objetivo: 1000, reparacao: 0, preco: 7000, iva: true };
  const numero = async (c: object | null) => { desenharPdf.mockClear(); await enviar("responderPdf", { pedido: { tipo: "avaliacao", consulta, entrada, contas: c } }, { cookie: `s=${JSON.stringify(c)}` }); return (desenharPdf.mock.calls[0] as unknown[] | undefined)?.[3]; };
  feitas = doLojista;
  expect(await numero(contas)).toBe("TA-7K4M-92QX"); expect(await numero({ ...contas, objetivo: 2000 })).toBeUndefined(); expect(await numero({ ...contas, mediana: 5000 })).toBeUndefined();
  feitas = null; expect(await numero({ ...contas, objetivo: 3000 })).toBeUndefined();
  await enviar("responderPdf", { pedido: { tipo: "avaliacao", entrada: { ...entrada, km: 5 }, contas: null } }); expect(desenharPdf).toHaveBeenLastCalledWith(expect.anything(), null, expect.any(String), undefined);
});
test("o link de uma consulta cancelada não abre, mas o ficheiro fica para quando ela for reativada", async () => {
  const { lerPartilha } = await import("./relatorio"), { codigo } = (await (await enviar("responderPartilha", { pedido: { tipo: "avaliacao", entrada, contas: null } }, { cookie: "s=1" })).json()).dados;
  suspensos = true; expect(await lerPartilha(codigo)).toBeNull(); expect((await enviar("responderPdf", { codigo })).status).toBe(404); expect(readdirSync(pasta)).toContain(`partilha-${codigo}.json`);
  suspensos = false; expect((await lerPartilha(codigo))?.codigo).toBe(codigo);
  ativos = false; expect(await lerPartilha(codigo)).toBeNull(); expect(readdirSync(pasta)).not.toContain(`partilha-${codigo}.json`);
});
test("a limpeza apaga PDF com mais de um dia, links fora do prazo e links desativados", async () => {
  const ontem = new Date(Date.now() - 25 * 3_600_000), antigo = new Date(Date.now() - 91 * 86_400_000);
  const criar = (nome: string, texto: string, em?: Date) => { writeFileSync(path.join(pasta, nome), texto); if (em) utimesSync(path.join(pasta, nome), em, em); };
  criar("velho.pdf", "x", ontem); criar("novo.pdf", "x"); criar("partilha-velha.json", "{}", antigo); criar("outra.txt", "x", antigo);
  criar("partilha-livre.json", JSON.stringify({ codigo: "a" })); criar("partilha-ativa.json", JSON.stringify({ codigo: "b", comDono: true })); criar("partilha-fechada.json", JSON.stringify({ codigo: "c", comDono: true }));
  jest.resetModules();
  const { limpar } = await import("./limpeza");
  await limpar(async (c) => c.filter((x) => x === "b"), async (nome) => { const p = JSON.parse(readFileSync(path.join(pasta, nome), "utf8")); return p.comDono ? p.codigo : null; });
  const ficaram = readdirSync(pasta);
  expect(ficaram).toEqual(expect.arrayContaining(["novo.pdf", "outra.txt", "partilha-livre.json", "partilha-ativa.json"]));
  for (const f of ["velho.pdf", "partilha-velha.json", "partilha-fechada.json"]) expect(ficaram).not.toContain(f);
});
test("os limites travam pedidos a mais e só deixam alguns PDF ao mesmo tempo", async () => {
  const { criarFila, criarLimite } = await import("./limites");
  const limite = criarLimite(1), req = new Request("http://site/pdf");
  for (let i = 0; i < 20; i++) limite(req);
  expect(() => limite(req)).toThrow("demasiados pedidos");
  const fila = criarFila(1, 1), soltar: (() => void)[] = [], fazer = () => new Promise<number>((r) => soltar.push(() => r(1)));
  const um = fila(fazer), dois = fila(fazer);
  await expect(fila(fazer)).rejects.toThrow("demasiados pedidos");
  expect(soltar).toHaveLength(1);
  soltar[0](); await um; await new Promise((r) => setTimeout(r)); soltar[1]();
  expect(await dois).toBe(1);
});
test("o link do anúncio segue para a API, para ele ficar fora da média, e fica no que se partilha", async () => {
  const anuncio = "https://www.olx.pt/d/anuncio/citroen-c3-IDx1.html", { codigo } = (await (await enviar("responderPartilha", { pedido: { tipo: "avaliacao", entrada, contas: null, anuncio } }, { cookie: "s=1" })).json()).dados;
  expect(pedidos.find((p) => p.url.endsWith("/avaliacoes"))?.corpo).toEqual({ ...entrada, anuncio });
  expect((await (await import("./relatorio")).lerPartilha(codigo))?.pedido).toMatchObject({ anuncio });
  await enviar("responderPdf", { codigo }); expect(desenharPdf).toHaveBeenLastCalledWith(expect.objectContaining({ tema: "anuncio", titulo: "O preço deste anúncio" }), "Ana", expect.anything(), undefined);
});
