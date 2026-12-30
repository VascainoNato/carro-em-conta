/** @jest-environment node */
const desenharPdf = jest.fn(async () => Buffer.from("%PDF"));
jest.mock("./pdf", () => ({ desenharPdf }));
const ID = "7f1f9a52-6a1c-4c0e-9a59-0d4a3ce0b111";
const dados = {
  viatura: { id: ID, nome: "AA-00-BB", marca: "Citroën", modelo: "c3", ano: 2018, km: 80_000, combustivel: null, caixa: null, valores: [] },
  avaliacao: { criterio: { anoMin: 2017, anoMax: 2019, kmMin: null, kmMax: null }, parecidos: 9, precos: { baixo: 8000, mercado: 9000, alto: 10_000, media: 9100 }, analise: null, intervalo: null, venda: null, porModelo: [], faixas: [], porAno: [], porKm: [], veiculos: [], detalhe: null, avisos: [] },
  oferta: { modelo: "c3", zonas: [] },
};
let recusa: string | null;
beforeEach(() => { recusa = null; desenharPdf.mockClear(); global.fetch = jest.fn(async (url: string) => Response.json(recusa && url.includes("/garagem/") ? { sucesso: false, erro: { codigo: recusa, mensagem: "x", pedidoId: "y" } } : { sucesso: true, dados: url.endsWith("/conta") ? { nome: "Ana Silva", stand: null } : dados })) as unknown as typeof fetch; });
const pedir = async (viatura: string) => (await import("./resposta")).responderPdf(new Request("http://site/pdf", { method: "POST", headers: { "content-type": "application/json", cookie: "sessao=x" }, body: JSON.stringify({ viatura }) }));

test("o relatório de um veículo pede-se com a sessão de quem o abre, e o nome do veículo não sai", async () => {
  const r = await pedir(ID); expect([r.status, r.headers.get("x-relatorio-nome")]).toEqual([200, "tabelauto-garagem-citroen-c3-de-2018-80-000-km.pdf"]);
  const [url, opcoes] = jest.mocked(fetch).mock.calls[0] as [string, RequestInit]; expect([url.endsWith(`/api/garagem/${ID}/relatorio`), opcoes.headers]).toEqual([true, { cookie: "sessao=x" }]);
  expect(JSON.stringify(desenharPdf.mock.calls)).not.toContain("AA-00-BB");
});
test("de outra pessoa, de uma loja ou com um id errado, não há PDF", async () => {
  for (const [codigo, estado] of [["NAO_ENCONTRADO", 404], ["SEM_PERMISSAO", 403], ["SEM_SESSAO", 401]] as const) { recusa = codigo; expect((await pedir(ID)).status).toBe(estado); }
  expect((await pedir("curto")).status).toBe(400); expect(desenharPdf).not.toHaveBeenCalled();
});
