import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PainelProcesso } from "@/components/quadro/PainelProcesso";
import { Quadro } from "@/components/quadro/Quadro";
import { ErroHttp } from "@/lib/http";
import { haQuanto, montarEvento, nomeDaAcao } from "@/lib/processos";
import * as contas from "@/services/conta.service";
import * as lojas from "@/services/loja.service";
import * as processos from "@/services/processo.service";
import type { Conta } from "@/types/conta.types";
import type { Cartao, Coluna, ColunaQuadro, DetalheProcesso, Processo, QuadroLoja } from "@/types/processo.types";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), usePathname: () => "/painel/quadro", useSearchParams: () => new URLSearchParams() }));
jest.mock("@/services/conta.service"); jest.mock("@/services/loja.service"); jest.mock("@/services/processo.service");
const aContas = jest.mocked(contas), aLoja = jest.mocked(lojas), api = jest.mocked(processos);

const GERENTE = { id: "g1", nome: "Gil Gerente", email: "gil@exemplo.pt", tipo: "gerente", loja: { id: "l1", nome: "Auto Silva" }, permissoes: ["processos:usar", "processos:decidir", "colaboradores:gerir", "consultas:loja"], criadaEm: "2026-01-01T00:00:00Z", telemovel: "912345678", stand: null, morada: { rua: "Rua A", codigoPostal: "1000-001", localidade: "Lisboa", concelho: { nome: "Lisboa", distrito: "Lisboa" } } } as unknown as Conta;
const consulta = (id: string, valor = 5400) => ({
  id, numero: `TA-7K4M-92Q${id}`, nome: null, tipo: "avaliacao", feitaEm: new Date().toISOString(), partilhadaEm: null, mercado: 7000, valor, veredicto: null,
  entrada: { operacao: "comprar", marca: "MINI", modelo: "Cooper", ano: 2009, km: 90000, combustivel: null, caixa: null, preco: null }, contas: { operacao: "comprar", objetivo: 1000, reparacao: 0, iva: false },
}) as unknown as Cartao["consulta"];
const processo = (p: Partial<Processo> = {}): Processo => ({ estado: "consulta", versao: 0, desde: new Date().toISOString(), aprovada: false, precoFinal: null, motivo: null, acimaDoLimite: null, posicao: null, minimo: null, pedido: null, acoes: ["aprovar", "devolver", "recusar"], destinos: [], coluna: null, ...p });
const cartao = (id: string, p?: Partial<Processo>): Cartao => ({ consulta: consulta(id), autor: { id: "v1", nome: "Vera Vendedora" }, processo: processo(p), pedido: null });
const detalhe = (p?: Partial<Processo>, resto: Partial<DetalheProcesso> = {}): DetalheProcesso => ({ ...cartao("X", p), propria: false, valorInicial: 5400, profissional: true, contas: { objetivo: 1000, reparacao: 0, iva: false, valor: 5400 }, proposta: { pode: "nao", operacao: "comprar", outrasContas: false, maximo: null, minimo: null, aprovado: null }, eventos: [], ...resto });
const DE_ORIGEM: [Coluna, string][] = [["consultas", "Consultas"], ["avaliacao", "Em avaliação"], ["alteracoes", "Alterações pedidas"], ["aprovadas", "Aprovadas"], ["proposta", "Proposta ao cliente"], ["concluidas", "Concluídas"]];
const doQuadro = (mais: Partial<ColunaQuadro>[] = []): QuadroLoja => { const c = DE_ORIGEM.map(([id, nome]) => ({ id, origem: id, nome, ativa: true, total: 0 }) as ColunaQuadro); return { versao: 3, colunas: [...c.slice(0, 5), ...(mais as ColunaQuadro[]), c[5]] }; };
const comColunas = (c: Record<string, Cartao[]>) => api.obterColuna.mockImplementation(async ({ coluna }) => ({ itens: c[coluna] ?? [], total: c[coluna]?.length ?? 0, paginas: 1 }));
const mostrar = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);
const coluna = (nome: string) => screen.getByRole("region", { name: new RegExp(`^${nome}`) });

beforeEach(() => { jest.clearAllMocks(); api.obterQuadro.mockResolvedValue(doQuadro()); api.obterPropostas.mockResolvedValue([]); api.experimentarPreco.mockResolvedValue({ de: null, ate: { preco: 5000, lucro: 1200, margem: 10, mercado: { diferenca: -2000, percentagem: -28.6 }, veredicto: { codigo: "compensa", mensagem: "Compensa" } } }); aContas.obterConta.mockResolvedValue(GERENTE); aLoja.obterEquipa.mockResolvedValue({ colaboradores: [], convites: [] }); });

test("os nomes e os tempos leem-se bem", () => {
  const agora = new Date("2026-12-28T12:00:00Z");
  expect([haQuanto("2026-12-28T11:59:40Z", agora), haQuanto("2026-12-28T11:20:00Z", agora), haQuanto("2026-12-28T09:00:00Z", agora), haQuanto("2026-12-27T09:00:00Z", agora), haQuanto("2026-12-20T09:00:00Z", agora)]).toEqual(["agora mesmo", "há 40 min", "há 3 h", "há 1 dia", "há 8 dias"]);
  expect([nomeDaAcao("pedir", "consulta"), nomeDaAcao("pedir", "alteracoes"), nomeDaAcao("propor", "feito"), nomeDaAcao("propor", "aprovada")]).toEqual(["Pedir avaliação do gerente", "Pedir nova avaliação", "Reabrir como proposta", "Passar a proposta"]);
  const e = montarEvento({ id: 1, acao: "aprovar", quem: null, quando: "2026-12-28T11:00:00Z", mensagem: null, dados: { antes: { objetivo: 1000, reparacao: 0, iva: false, valor: 5400 }, depois: { objetivo: 1500, reparacao: 0, iva: false, valor: 4900 } } }, agora);
  expect(e.quem).toBe("Conta eliminada"); expect(e.mudancas.map((m) => m.rotulo)).toEqual(["Lucro pretendido", "Preço"]);
});

test("cada consulta aparece na sua coluna, com o que convém saber", async () => {
  comColunas({ consultas: [cartao("A", { acimaDoLimite: 5000 })], proposta: [cartao("B", { estado: "proposta", versao: 1, acoes: [] })], concluidas: [cartao("C", { estado: "perdido", motivo: "preco", versao: 2, acoes: [] })] });
  mostrar(<Quadro />);
  await waitFor(() => expect(within(coluna("Consultas")).getByText("TA-7K4M-92QA")).toBeTruthy());
  expect(within(coluna("Consultas")).getByText(/Limite do vendedor:/)).toBeTruthy(); expect(within(coluna("Consultas")).getByText("Vera Vendedora")).toBeTruthy();
  expect(within(coluna("Proposta ao cliente")).getByText("Sem avaliação do gerente")).toBeTruthy();
  expect(within(coluna("Concluídas")).getByText("Perdido: Preço")).toBeTruthy();
  expect(within(coluna("Aprovadas")).getByText("Nenhuma aprovada por seguir.")).toBeTruthy();
  // Sem ações, não há menu nem se arrasta.
  expect(within(coluna("Concluídas")).queryByRole("button")).toBeNull(); expect(within(coluna("Concluídas")).getByRole("listitem").getAttribute("draggable")).toBe("false");
});

test("ao arrastar, só recebe quem pode; onde falta o motivo, abre a janela", async () => {
  comColunas({ avaliacao: [cartao("X", { estado: "avaliacao", versao: 3 })] }); api.obterProcesso.mockResolvedValue(detalhe({ estado: "avaliacao", versao: 3 })); api.agirNoProcesso.mockResolvedValue(detalhe({ estado: "alteracoes", versao: 4 }));
  mostrar(<Quadro />);
  const item = await waitFor(() => within(coluna("Em avaliação")).getByRole("listitem")), dataTransfer = { setData: jest.fn(), effectAllowed: "", dropEffect: "" };
  fireEvent.dragStart(item, { dataTransfer });
  fireEvent.drop(coluna("Proposta ao cliente"), { dataTransfer }); expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.dragStart(item, { dataTransfer }); fireEvent.drop(coluna("Alterações pedidas"), { dataTransfer });
  const janela = await screen.findByRole("dialog", { name: "Pedir alterações" });
  await waitFor(() => expect(within(janela).getByRole("button", { name: "Pedir alterações" })).toHaveProperty("disabled", false));
  fireEvent.click(within(janela).getByRole("button", { name: "Pedir alterações" }));
  expect(await within(janela).findByText("Escolha pelo menos um ponto.")).toBeTruthy(); expect(api.agirNoProcesso).not.toHaveBeenCalled();
  fireEvent.click(within(janela).getByRole("checkbox", { name: "Outro assunto" })); fireEvent.change(within(janela).getByLabelText("Descreva a alteração"), { target: { value: "Falta a revisão." } });
  fireEvent.click(within(janela).getByRole("button", { name: "Pedir alterações" }));
  await waitFor(() => expect(api.agirNoProcesso).toHaveBeenCalledWith("X", { versao: 3, acao: "devolver", mensagem: null, pedido: { outro: "Falta a revisão." } }));
  expect(await screen.findByText(/Alterações pedidas. Quem fez/)).toBeTruthy();
});

test("largar em Concluídas pergunta como terminou", async () => {
  comColunas({ proposta: [cartao("X", { estado: "proposta", versao: 2, acoes: ["fechar", "perder"] })] }); api.obterProcesso.mockResolvedValue(detalhe({ estado: "proposta", versao: 2, acoes: ["fechar", "perder"] })); api.agirNoProcesso.mockResolvedValue(detalhe({ estado: "perdido", versao: 3, motivo: "preco" }));
  mostrar(<Quadro />);
  const item = await waitFor(() => within(coluna("Proposta ao cliente")).getByRole("heading", { level: 3 }).closest("li")!), dataTransfer = { setData: jest.fn() };
  fireEvent.dragStart(item, { dataTransfer }); fireEvent.drop(coluna("Concluídas"), { dataTransfer });
  const janela = await screen.findByRole("dialog", { name: "Para onde segue?" });
  fireEvent.click(await within(janela).findByRole("button", { name: /Negócio feito/ })); expect(await within(janela).findByLabelText("Preço por que comprou")).toBeTruthy();
  fireEvent.click(within(janela).getByRole("button", { name: "Voltar" })); fireEvent.click(await within(janela).findByRole("button", { name: /Negócio perdido/ }));
  fireEvent.click(await within(janela).findByRole("button", { name: "Guardar" })); expect(await within(janela).findByText("Escolha o motivo.", { selector: "p,span" })).toBeTruthy();
  fireEvent.change(within(janela).getByLabelText("Motivo"), { target: { value: "preco" } }); fireEvent.click(within(janela).getByRole("button", { name: "Guardar" }));
  await waitFor(() => expect(api.agirNoProcesso).toHaveBeenCalledWith("X", { versao: 2, acao: "perder", motivo: "preco", mensagem: null }));
});

const OFICINA = { id: "u1", origem: null, nome: "Na oficina", ativa: true, total: 2 };
test("as colunas da loja aparecem pelo nome dela, e move-se para lá pelo menu ou a arrastar", async () => {
  api.obterQuadro.mockResolvedValue(doQuadro([OFICINA])); comColunas({ consultas: [cartao("X", { acoes: ["pedir", "mover"], destinos: ["u1"] })] }); api.agirNoProcesso.mockResolvedValue(detalhe({ estado: "propria", coluna: "u1", passo: "Na oficina", versao: 1 }));
  mostrar(<Quadro />);
  const item = await waitFor(() => within(coluna("Consultas")).getByRole("listitem")), dataTransfer = { setData: jest.fn() };
  expect(screen.queryByRole("button", { name: "Personalizar colunas" })).toBeNull();
  fireEvent.click(within(item).getByRole("button", { name: /^Ações para/ })); expect(await screen.findByRole("menuitem", { name: "Mover para Na oficina" })).toBeTruthy();
  fireEvent.dragStart(item, { dataTransfer }); fireEvent.drop(coluna("Na oficina"), { dataTransfer });
  await waitFor(() => expect(api.agirNoProcesso).toHaveBeenCalledWith("X", { versao: 0, acao: "mover", coluna: "u1" }));
  expect(await screen.findByText("A consulta passou para Na oficina.")).toBeTruthy();
});
test("o lojista personaliza: nomes, ordem, uma nova, e para onde vão as da coluna que sai", async () => {
  aContas.obterConta.mockResolvedValue({ ...GERENTE, tipo: "lojista", permissoes: [...GERENTE.permissoes, "quadro:editar"] }); api.obterQuadro.mockResolvedValue(doQuadro([OFICINA])); comColunas({}); api.gravarQuadro.mockResolvedValue(doQuadro());
  mostrar(<Quadro />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Personalizar colunas" })).toHaveProperty("disabled", false)); fireEvent.click(screen.getByRole("button", { name: "Personalizar colunas" }));
  const j = within(await screen.findByRole("dialog", { name: "Personalizar colunas" }));
  expect(j.queryByRole("button", { name: 'Eliminar "Consultas"' })).toBeNull(); expect(j.queryByRole("button", { name: 'Eliminar "Concluídas"' })).toBeNull();
  fireEvent.click(j.getByRole("button", { name: 'Eliminar "Aprovadas"' })); expect(j.queryByDisplayValue("Em avaliação")).toBeNull(); expect(j.getByRole("button", { name: "Avaliação do gerente (3 colunas)" })).toBeTruthy();
  fireEvent.click(j.getByRole("button", { name: 'Eliminar "Na oficina"' }));
  fireEvent.click(j.getByRole("button", { name: "Adicionar coluna" })); fireEvent.click(j.getByRole("button", { name: "Guardar colunas" }));
  expect(await j.findByText("Escreva o nome da coluna.")).toBeTruthy(); expect(j.getByText("Escolha para onde vão estas consultas.")).toBeTruthy(); expect(api.gravarQuadro).not.toHaveBeenCalled();
  fireEvent.change(j.getByLabelText("Nome da coluna 3"), { target: { value: "Fotografias" } }); fireEvent.click(j.getByRole("button", { name: 'Passar "Fotografias" para antes' }));
  fireEvent.change(j.getByLabelText('2 consultas de "Na oficina" vão para'), { target: { value: "proposta" } }); fireEvent.click(j.getByRole("button", { name: "Guardar colunas" }));
  await waitFor(() => expect(api.gravarQuadro.mock.calls[0]?.[0]).toEqual({ versao: 3, colunas: [{ id: "consultas", nome: "Consultas" }, { id: null, nome: "Fotografias" }, { id: "proposta", nome: "Proposta ao cliente" }, { id: "concluidas", nome: "Concluídas" }], destinos: { u1: "proposta" } }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

describe("no resultado", () => {
  test("o gerente corrige as contas e vê como fica antes de aprovar", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    api.obterProcesso.mockResolvedValue(detalhe({ estado: "avaliacao", versao: 1 })); api.experimentarContas.mockResolvedValue({ valor: 4900, rotulo: "Preço máximo a pagar", veredicto: null, lucro: null } as never);
    const aprovada = detalhe({ estado: "aprovada", versao: 2, aprovada: true, acoes: [] }, { consulta: consulta("X", 4900) });
    api.agirNoProcesso.mockImplementation(async () => { api.obterProcesso.mockResolvedValue(aprovada); return aprovada; });
    mostrar(<PainelProcesso consulta="X" />);
    fireEvent.click(await screen.findByRole("button", { name: "Aprovar" }));
    const janela = await screen.findByRole("dialog", { name: "Aprovar" });
    fireEvent.change(within(janela).getByLabelText(/lucr|ganhar/i, { selector: "input" }), { target: { value: "1500" } });
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(await within(janela).findByText(/4.?900/)).toBeTruthy();
    fireEvent.click(within(janela).getByRole("button", { name: "Aprovar" }));
    await waitFor(() => expect(api.agirNoProcesso).toHaveBeenCalledWith("X", expect.objectContaining({ versao: 1, acao: "aprovar", valor: null, contas: expect.objectContaining({ objetivo: 1500 }) })));
    expect(await screen.findByText(/Preço máximo.*, aprovado/)).toBeTruthy(); jest.useRealTimers();
  });
  test("quem pede a avaliação indica o preço, e vê o que ele dá à loja", async () => {
    api.obterProcesso.mockResolvedValue(detalhe({ acoes: ["pedir"] }, { propria: true })); api.agirNoProcesso.mockResolvedValue(detalhe({ estado: "avaliacao", versao: 1, acoes: [] }));
    mostrar(<PainelProcesso consulta="X" />);
    fireEvent.click(await screen.findByRole("button", { name: "Pedir avaliação do gerente" })); const j = within(await screen.findByRole("dialog"));
    expect((await j.findByRole("radio", { name: "Ainda não sei" }) as HTMLInputElement).checked).toBe(true); expect(api.experimentarPreco).not.toHaveBeenCalled();
    fireEvent.click(j.getByRole("radio", { name: "Intervalo" })); fireEvent.change(j.getByLabelText("De"), { target: { value: "5000" } }); fireEvent.change(j.getByLabelText("Até"), { target: { value: "4000" } });
    fireEvent.click(j.getByRole("button", { name: "Pedir avaliação" })); expect(await j.findByText("Indique um valor acima do primeiro.")).toBeTruthy(); expect(api.agirNoProcesso).not.toHaveBeenCalled();
    fireEvent.change(j.getByLabelText("Até"), { target: { value: "5300" } }); expect(await j.findByText(/Lucro previsto/)).toBeTruthy(); expect(j.getByText(/2.?000.*abaixo do preço de mercado/)).toBeTruthy();
    fireEvent.click(j.getByRole("button", { name: "Pedir avaliação" }));
    await waitFor(() => expect(api.agirNoProcesso).toHaveBeenCalledWith("X", { versao: 0, acao: "pedir", mensagem: null, contas: null, posicao: { de: 5000, ate: 5300 } }));
  });
  test("o gerente escolhe os pontos: cada um abre o seu campo, e só esses seguem", async () => {
    api.obterProcesso.mockResolvedValue(detalhe({ estado: "avaliacao", versao: 1, posicao: { de: null, ate: 5300 } })); api.experimentarContas.mockResolvedValue({ valor: 4900, rotulo: "", veredicto: null, lucro: null } as never); api.agirNoProcesso.mockResolvedValue(detalhe({ estado: "alteracoes", versao: 2, acoes: [] }));
    mostrar(<PainelProcesso consulta="X" />); expect(await screen.findByText(/Preço a apresentar ao cliente/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pedir alterações" })); const j = within(await screen.findByRole("dialog", { name: "Pedir alterações" }));
    expect(j.getByText(/^Agora: 5.?300/)).toBeTruthy(); expect(j.queryByRole("list", { name: "A este preço" })).toBeNull(); expect(j.queryByLabelText("Valor pedido")).toBeNull();
    for (const nome of ["Preço a apresentar", "Reparações e despesas", "IVA sobre a margem"]) fireEvent.click(j.getByRole("checkbox", { name: nome }));
    fireEvent.change(j.getByLabelText("Preço máximo a pagar"), { target: { value: "5000" } }); fireEvent.click(j.getByRole("button", { name: "Pedir alterações" }));
    expect(await j.findByText("Indique um valor diferente do atual.")).toBeTruthy(); expect(api.agirNoProcesso).not.toHaveBeenCalled();
    fireEvent.change(j.getByLabelText("Valor pedido"), { target: { value: "300" } }); fireEvent.click(j.getByRole("button", { name: "Pedir alterações" }));
    await waitFor(() => expect(api.agirNoProcesso).toHaveBeenCalledWith("X", { versao: 1, acao: "devolver", mensagem: null, pedido: { preco: { de: null, ate: 5000 }, reparacao: 300, iva: true } }));
  });
  const devolvida = (pedido: Processo["pedido"], acoes: Processo["acoes"]) => detalhe({ estado: "alteracoes", versao: 2, acoes, pedido, posicao: { de: null, ate: 5300 } }, { propria: true, eventos: [{ id: 2, acao: "devolver", quem: "Gil Gerente", quando: new Date().toISOString(), mensagem: "Veja isto.", dados: { ...(pedido && { pedido, agora: { preco: { de: null, ate: 5300 }, contas: { objetivo: 1000, reparacao: 0, iva: false, valor: 5400 } } }) } }] });
  test("quem fez a consulta vê o que o gerente pediu, e aceita sem enviar valores", async () => {
    api.obterProcesso.mockResolvedValue(devolvida({ preco: { de: 4500, ate: 5000 }, reparacao: 300 }, ["pedir", "aceitar", "perder"])); api.agirNoProcesso.mockResolvedValue(detalhe({ estado: "aprovada", versao: 3, aprovada: true, acoes: [] }));
    mostrar(<PainelProcesso consulta="X" />); const caixa = within(await screen.findByRole("region", { name: "Alterações pedidas" }));
    expect(caixa.getByRole("heading").textContent).toBe("Gil Gerente pediu para alterar"); expect(caixa.getAllByRole("listitem").map((l) => l.textContent!.replace(/\s/g, " "))).toEqual([expect.stringMatching(/Preço a apresentar: 5.300.* → 4.500.* a 5.000/), expect.stringMatching(/Reparações e despesas: 0.* → 300/)]);
    fireEvent.click(caixa.getByRole("button", { name: "Aceitar alterações" })); fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Aceitar alterações" }));
    await waitFor(() => expect(api.agirNoProcesso).toHaveBeenCalledWith("X", { versao: 2, acao: "aceitar" }));
  });
  test("ajustar abre já com os valores pedidos; um pedido antigo, só com texto, continua a ler-se", async () => {
    api.experimentarContas.mockResolvedValue({ valor: 4900, rotulo: "", veredicto: null, lucro: null } as never); api.agirNoProcesso.mockResolvedValue(detalhe({ estado: "avaliacao", versao: 3, acoes: [] }));
    api.obterProcesso.mockResolvedValue(devolvida({ preco: { de: 4500, ate: 5000 }, reparacao: 300, outro: "Fale comigo." }, ["pedir", "perder"]));
    const { unmount } = mostrar(<PainelProcesso consulta="X" />); expect(await within(await screen.findByRole("region", { name: "Alterações pedidas" })).findByText("Fale comigo.")).toBeTruthy(); expect(screen.queryByRole("button", { name: "Aceitar alterações" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ajustar e responder" })); const j = within(await screen.findByRole("dialog"));
    expect((j.getByLabelText("Até") as HTMLInputElement).value).toMatch(/5\.000/); expect((j.getByLabelText("Reparações e despesas") as HTMLInputElement).value).toMatch(/300/);
    fireEvent.click(j.getByRole("button", { name: "Pedir avaliação" })); await waitFor(() => expect(api.agirNoProcesso).toHaveBeenCalledWith("X", expect.objectContaining({ acao: "pedir", posicao: { de: 4500, ate: 5000 }, contas: expect.objectContaining({ objetivo: 1000, reparacao: 300 }) })));
    unmount(); api.obterProcesso.mockResolvedValue(devolvida(null, ["pedir", "perder"])); mostrar(<PainelProcesso consulta="X" />); expect(await within(await screen.findByRole("region", { name: "Alterações pedidas" })).findByText("Veja isto.")).toBeTruthy();
  });
  test("se outra pessoa mudou entretanto, diz-se porquê", async () => {
    api.obterProcesso.mockResolvedValue(detalhe({ estado: "aprovada", versao: 1, acoes: ["propor"] })); api.agirNoProcesso.mockRejectedValue(new ErroHttp("PROCESSO_MUDOU", "Esta consulta mudou entretanto."));
    mostrar(<PainelProcesso consulta="X" />);
    fireEvent.click(await screen.findByRole("button", { name: "Passar a proposta" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Passar a proposta" })).getByRole("button", { name: "Passar a proposta" }));
    expect((await screen.findByRole("alert")).textContent).toContain("mudou entretanto"); await waitFor(() => expect(api.obterProcesso.mock.calls.length).toBeGreaterThan(1));
  });
  test("fora da loja, não aparece nada", async () => {
    api.obterProcesso.mockRejectedValue(new ErroHttp("NAO_ENCONTRADO", "Não existe."));
    const { container } = mostrar(<PainelProcesso consulta="X" />);
    await waitFor(() => expect(api.obterProcesso).toHaveBeenCalled()); expect(container.textContent).toBe("");
  });
});
