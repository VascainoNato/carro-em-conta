/** @jest-environment node */
import type { PropostaPublica } from "@/types/proposta.types";

const desenharProposta = jest.fn(async () => Buffer.from("%PDF"));
jest.mock("./pdf", () => ({ desenharProposta }));
const p: PropostaPublica = { operacao: "comprar", carro: { marca: "Citroën", modelo: "c3", ano: 2018, km: 80000, combustivel: null, caixa: null }, precoDe: null, preco: 8000, cliente: "Sr. Alves", mensagem: null, criadaEm: "2026-12-28T10:00:00Z", validaAte: "2027-01-04", expirada: false, loja: "Auto Silva", vendedor: "Rita", contacto: "rita@exemplo.pt", pedido: false };
let resposta: object;
beforeEach(() => { desenharProposta.mockClear(); resposta = { sucesso: true, dados: p }; global.fetch = jest.fn(async () => Response.json(resposta)) as unknown as typeof fetch; });
const pedir = async (proposta: string) => (await import("./resposta")).responderPdf(new Request("http://site/pdf", { method: "POST", headers: { "content-type": "application/json", cookie: "sessao=x" }, body: JSON.stringify({ proposta }) }));

test("o PDF da proposta sai só com o código, sem a sessão de quem o abre", async () => {
  const r = await pedir("a".repeat(32));
  expect([r.status, r.headers.get("x-relatorio-nome")]).toEqual([200, "proposta-citroen-c3-de-2018.pdf"]);
  const [url, opcoes] = jest.mocked(fetch).mock.calls[0] as [string, RequestInit];
  expect([url.endsWith("/api/propostas/ler"), opcoes.headers]).toEqual([true, { "content-type": "application/json" }]);
});
test("desativada ou com um código errado, não há PDF", async () => {
  resposta = { sucesso: false, erro: { codigo: "NAO_ENCONTRADO", mensagem: "x", pedidoId: "y" } };
  expect((await pedir("b".repeat(32))).status).toBe(404); expect((await pedir("curto")).status).toBe(400); expect(desenharProposta).not.toHaveBeenCalled();
});
