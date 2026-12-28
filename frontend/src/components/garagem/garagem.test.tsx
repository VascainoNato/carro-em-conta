import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Garagem } from "@/components/garagem/Garagem";
import { GuardarNaGaragem } from "@/components/garagem/GuardarNaGaragem";
import { comEsteCarro, escreverViatura, lerViatura } from "@/hooks/useJanelaViatura";
import { ErroHttp } from "@/lib/http";
import { montarAviso } from "@/lib/notificacoes";
import { erroDoFicheiro, filtrosParado, montarAberta, montarResumoGaragem, montarViatura } from "@/lib/vistaGaragem";
import * as avaliacoes from "@/services/avaliacao.service";
import * as contas from "@/services/conta.service";
import * as api from "@/services/garagem.service";
import { reporGaragem } from "@/stores/garagem.store";
import type { Conta, Permissao } from "@/types/conta.types";
import type { PaginaGaragem, ViaturaAberta } from "@/types/garagem.types";
import type { Notificacao } from "@/types/notificacao.types";

let procura = "";
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/painel/garagem", useSearchParams: () => new URLSearchParams(procura) }));
jest.mock("@/services/conta.service"); jest.mock("@/services/garagem.service"); jest.mock("@/services/avaliacao.service");
const aApi = jest.mocked(api), aContas = jest.mocked(contas);

const CATALOGO = [{ marca: "MINI", modelos: [{ modelo: "cooper", anuncios: 9, grupo: null, versao: null }] }];
const LOJA = { entradaEm: "2026-10-01", precoCompra: 5000, despesas: 300, objetivo: 1000, objetivoEm: "euros" as const, iva: true, custoDia: 5, anunciado: 7900 };
const carro = (p: Partial<ViaturaAberta> = {}): ViaturaAberta => ({
  id: "v1", criadaEm: "2026-10-01T10:00:00Z", consulta: null, nome: null, marca: "MINI", modelo: "cooper", ano: 2009, km: 90_000, combustivel: "gasolina", caixa: null, aviso: "mensal", loja: null, contas: null,
  primeiro: { dia: "2026-10-01", mercado: 7500 }, atual: { dia: "2026-12-10", mercado: 7000 }, medidoEm: "2026-12-10", valores: [{ dia: "2026-10-01", mercado: 7500, anuncios: 20 }, { dia: "2026-11-01", mercado: null, anuncios: 2 }, { dia: "2026-12-10", mercado: 7000, anuncios: 18 }], ...p,
});
const DA_LOJA = carro({ loja: LOJA, contas: { dias: 70, fase: 2, custoParado: 350, desvalorizacao: 500, precoComLucro: 6900, lucroEntrada: 1500, lucroHoje: 700, lucroPerdido: 800 } });
const conta = (tipo: Conta["tipo"], ...permissoes: Permissao[]) => ({ id: "c1", nome: "Ana Silva", email: "ana@exemplo.pt", tipo, stand: null, morada: { rua: "Rua A", codigoPostal: "1000-001", localidade: "Lisboa", concelho: { codigo: "1106", nome: "Lisboa", distrito: "Lisboa" } }, loja: tipo === "particular" ? null : { id: "l1", nome: "Auto Ana" }, permissoes: ["garagem:usar", ...permissoes] }) as unknown as Conta;
const pagina = (itens: ViaturaAberta[], loja: PaginaGaragem["resumo"]["loja"] = null): PaginaGaragem => ({ itens, total: itens.length, paginas: 1, resumo: { total: itens.length, maximo: loja ? 500 : 10, valor: 7000 * itens.length, comValor: itens.length, loja } });
const RESUMO_LOJA = { fases: [0, 0, 1, 0], custoParado: 350, lucroPerdido: 800, comLucro: 1 };
/** Os valores têm um espaço que não parte a linha. */
const liso = <T,>(x: T): T => JSON.parse(JSON.stringify(x).replaceAll("\u00a0", " "));
const mostrar = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

beforeEach(() => { jest.clearAllMocks(); procura = ""; reporGaragem(); aContas.obterConta.mockResolvedValue(conta("particular")); jest.mocked(avaliacoes.obterCatalogo).mockResolvedValue(CATALOGO); aApi.obterGaragem.mockResolvedValue(pagina([carro()])); aApi.obterViatura.mockResolvedValue(carro()); aApi.obterEnvios.mockResolvedValue([]); });

test("o preço e a mudança leem-se em texto, e sem preço não se inventa um", () => {
  expect(liso(montarViatura(carro()))).toMatchObject({ titulo: "MINI Cooper", preco: "7.000 €", mudanca: { sentido: "desceu", texto: "Desceu 500 € desde 01/10" }, parado: null });
  expect(montarViatura(carro({ primeiro: null, atual: null }))).toMatchObject({ preco: null, mudanca: null });
  expect(montarViatura(carro({ nome: "Do pai" })).detalhe).toContain("MINI Cooper");
  expect(montarViatura(DA_LOJA).parado).toEqual({ dias: "70 dias", texto: "Há 70 dias no stand", tom: "atencao" });
});
test("a evolução salta os dias sem preço e as contas só têm o que se sabe", () => {
  const a = liso(montarAberta(DA_LOJA)), rotulos = a.contas.map((c) => c.rotulo);
  expect(a.linha!.pontos).toHaveLength(2); expect(a.faltam).toBeNull();
  expect(rotulos).toEqual(["Entrou no stand", "Preço anunciado", "Preço de mercado", "Preço que mantém o lucro pretendido", "Custo de estar parado (5 € por dia)", "Descida do preço de mercado", "Lucro previsto na entrada", "Lucro previsto hoje", "Lucro perdido desde a entrada"]);
  const sem = montarAberta({ ...DA_LOJA, loja: { ...LOJA, precoCompra: null }, contas: { ...DA_LOJA.contas!, precoComLucro: null, lucroEntrada: null, lucroHoje: null, lucroPerdido: null } });
  expect(sem.faltam).toBe("Indique o preço de compra para ver as contas do lucro."); expect(sem.contas.some((c) => /[Ll]ucro/.test(c.rotulo))).toBe(false);
  expect(montarAberta({ ...DA_LOJA, loja: { ...LOJA, despesas: null } }).faltam).toBe("Sem contar as despesas.");
  expect(montarAberta(carro({ valores: [] })).nota).toMatch(/Ainda não há carros semelhantes/);
});
test("o resumo e os filtros da loja contam quem já passou cada marco", () => {
  const r = { total: 6, maximo: 500, valor: 30_000, comValor: 5, loja: { fases: [3, 1, 1, 1], custoParado: 10, lucroPerdido: -200, comLucro: 2 } };
  expect(filtrosParado(r).map((f) => f.rotulo)).toEqual(["Todos (6)", "30 dias ou mais (3)", "60 dias ou mais (2)", "90 dias ou mais (1)"]);
  expect(liso(montarResumoGaragem(r).at(-1))).toMatchObject({ rotulo: "Lucro ganho desde a entrada", valor: "200 €" });
  expect(filtrosParado({ ...r, loja: null })).toEqual([]); expect(montarResumoGaragem({ ...r, loja: null })).toHaveLength(2);
});
test("o formulário lê e volta a escrever o mesmo carro", () => {
  const { marca, modelo, ano, km, combustivel, caixa, nome, aviso, loja } = DA_LOJA, pedido = { marca, modelo, ano, km, combustivel, caixa, nome, aviso, loja };
  expect(lerViatura(escreverViatura(DA_LOJA, CATALOGO), true)).toEqual({ erros: {}, pedido });
  const vazio = lerViatura({ ...escreverViatura(DA_LOJA, CATALOGO), marca: "", grupo: "", modelo: "", ano: "", entradaEm: "" }, true);
  expect(vazio.pedido).toBeUndefined(); expect(Object.keys(vazio.erros).sort()).toEqual(["ano", "entradaEm", "marca"]);
  // Com "Não sei", o que se escreveu fica guardado mas não segue. O que veio por saber volta com a roda ligada.
  const semDespesas = lerViatura({ ...escreverViatura(DA_LOJA, CATALOGO), naoSei: ["reparacao", "km", "objetivo"] }, true).pedido!;
  expect(semDespesas).toMatchObject({ km: null, loja: { despesas: null, objetivo: null, custoDia: 5 } });
  expect(escreverViatura(semDespesas, CATALOGO).naoSei).toEqual(["km", "caixa", "reparacao", "objetivo"]);
  // Um modelo que já ninguém anuncia continua a poder ser alterado.
  const antigo = { ...DA_LOJA, marca: "Lancia", modelo: "delta" };
  expect(lerViatura(escreverViatura(antigo, comEsteCarro(CATALOGO, antigo)), true).pedido).toMatchObject({ marca: "Lancia", modelo: "delta" });
  expect(comEsteCarro(CATALOGO, DA_LOJA)).toBe(CATALOGO);
});
test("quem não sabe o ano certo indica um intervalo", () => {
  const de = (p: object) => lerViatura({ ...escreverViatura(DA_LOJA, CATALOGO), anoEm: "intervalo", ...p }, true), entre = de({ anoMin: "2008", anoMax: "2010" });
  expect(entre.pedido).toMatchObject({ ano: null, anoMin: 2008, anoMax: 2010 }); expect(de({ anoMin: "2008" }).pedido).toMatchObject({ ano: null, anoMin: 2008 });
  expect(lerViatura(escreverViatura(entre.pedido!, CATALOGO), true)).toEqual(entre);
  expect(de({})).toEqual({ erros: { anoMin: "Indique pelo menos um dos anos." } }); expect(Object.keys(de({ anoMin: "2010", anoMax: "2008" }).erros)).toEqual(["anoMax"]);
  expect([{ anoMin: 2008, anoMax: 2010 }, { anoMin: 2008 }, { anoMax: 2010 }].map((a) => montarViatura(carro({ ano: null, ...a })).detalhe.split(" · ")[0])).toEqual(["2008 a 2010", "desde 2008", "até 2010"]);
});
test("o interruptor do ano abre o intervalo, e um lado em falta não deixa avançar", async () => {
  aApi.juntarViatura.mockResolvedValue(carro());
  mostrar(<Garagem />); fireEvent.click(await screen.findByRole("button", { name: "Adicionar carro" }));
  const janela = within(await screen.findByRole("dialog")), seguir = () => fireEvent.click(janela.getByRole("button", { name: "Continuar" })); await janela.findByLabelText("Marca");
  for (const [campo, value] of [["Marca", "MINI"], ["Modelo", "Cooper"]]) fireEvent.change(janela.getByLabelText(campo), { target: { value } });
  fireEvent.click(janela.getByRole("switch", { name: "Não sei o ano exato" })); seguir(); expect(await janela.findByText("Indique pelo menos um dos anos.")).toBeTruthy();
  fireEvent.change(janela.getByLabelText("De"), { target: { value: "2008" } }); expect(janela.queryByText("Indique pelo menos um dos anos.")).toBeNull();
  fireEvent.change(janela.getByLabelText("Até"), { target: { value: "2010" } }); seguir(); fireEvent.click(janela.getByRole("button", { name: "Adicionar" }));
  await waitFor(() => expect(aApi.juntarViatura.mock.calls[0]?.[0]).toMatchObject({ ano: null, anoMin: 2008, anoMax: 2010 }));
});
test("só segue um ficheiro do formato certo e até 4 MB", () => {
  expect([["a.xlsx", 10], ["A.CSV", 10], ["a.pdf", 10], ["a.zip", 5 * 1024 * 1024], ["a.csv", 0]].map(([name, size]) => erroDoFicheiro({ name, size } as File))).toEqual([null, null, "Escolha um ficheiro XLSX, CSV ou ZIP.", "O ficheiro tem mais de 4 MB.", "O ficheiro está vazio."]);
});
test("os avisos da garagem abrem o carro, ou a lista quando são vários", () => {
  const aviso = (n: object) => liso(montarAviso({ id: 1, pessoa: null, loja: null, criadaEm: "2026-12-28T09:00:00Z", lida: false, ...n } as Notificacao, new Date("2026-12-28T12:00:00Z")));
  const um = { id: "v1", carro: "MINI Cooper 2009", mercado: 7000, antes: 7500 };
  expect(aviso({ tipo: "garagem-valor", dados: { total: 1, carros: [um] } })).toMatchObject({ sinal: "informacao", texto: "MINI Cooper 2009: 7.000 €. No aviso anterior: 7.500 €.", href: "/painel/garagem?carro=v1" });
  expect(aviso({ tipo: "garagem-valor", dados: { total: 3, carros: [um] } })).toMatchObject({ href: "/painel/garagem" });
  expect(aviso({ tipo: "garagem-parado", dados: { total: 1, carros: [{ id: "v1", carro: "MINI Cooper 2009", dias: 60, mercado: 7000, precoComLucro: null }] } })).toMatchObject({ sinal: "perigo", texto: "MINI Cooper 2009 está há 60 dias no stand. Preço de mercado: 7.000 €." });
  expect(aviso({ tipo: "stock-estado", dados: { ficheiro: "a.csv", estado: "concluido" } })).toMatchObject({ sinal: "livre", titulo: "Stock tratado" });
});

test("o particular vê os seus carros, sem nada da loja, e adiciona um", async () => {
  aApi.juntarViatura.mockResolvedValue(carro());
  mostrar(<Garagem />);
  expect(await screen.findByRole("button", { name: "MINI Cooper" })).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1, name: "Minha garagem" })).toBeTruthy(); expect(screen.queryByText(/no stand|parados/)).toBeNull(); expect(screen.queryByRole("button", { name: "Enviar ficheiro" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Adicionar carro" }));
  const janela = await screen.findByRole("dialog", { name: "Adicionar um carro" });
  fireEvent.click(await within(janela).findByRole("button", { name: "Continuar" }));
  expect(await within(janela).findByText("Escolha a marca.")).toBeTruthy(); expect(aApi.juntarViatura).not.toHaveBeenCalled(); expect(within(janela).queryByText("No stand")).toBeNull();
  fireEvent.change(within(janela).getByLabelText("Marca"), { target: { value: "MINI" } }); fireEvent.change(within(janela).getByLabelText("Modelo"), { target: { value: "Cooper" } }); fireEvent.change(within(janela).getByLabelText("Ano"), { target: { value: "2009" } });
  fireEvent.click(within(janela).getByRole("button", { name: "Continuar" }));
  // "Não sei" desliga o campo sem perder o que lá estava, e voltar atrás também não perde nada.
  const km = () => within(janela).getByLabelText<HTMLInputElement>("Quilómetros"), roda = () => within(janela).getByRole("switch", { name: "Não sei (Quilómetros)" });
  fireEvent.change(km(), { target: { value: "90000" } }); fireEvent.click(roda()); expect(km()).toBeDisabled(); expect(km().value).toBe("");
  fireEvent.click(roda()); expect(km().value).toBe("90.000"); fireEvent.click(roda());
  fireEvent.click(within(janela).getByRole("button", { name: "Voltar" })); expect(within(janela).getByLabelText<HTMLInputElement>("Ano").value).toBe("2009"); fireEvent.click(within(janela).getByRole("button", { name: "Continuar" }));
  fireEvent.click(within(janela).getByRole("button", { name: "Adicionar" }));
  await waitFor(() => expect(aApi.juntarViatura.mock.calls[0]?.[0]).toEqual({ marca: "MINI", modelo: "cooper", ano: 2009, km: null, combustivel: null, caixa: null, nome: null, aviso: "mensal", loja: null }));
  expect(await screen.findByText("Carro adicionado à garagem.")).toBeTruthy();
});
test("uma garagem cheia di-lo dentro da janela", async () => {
  aApi.juntarViatura.mockRejectedValue(new ErroHttp("LIMITE_ATINGIDO", "A garagem está cheia: leva até 10 carros."));
  mostrar(<Garagem />); fireEvent.click(await screen.findByRole("button", { name: "Adicionar carro" }));
  const janela = await screen.findByRole("dialog"); await within(janela).findByLabelText("Marca");
  for (const [campo, value] of [["Marca", "MINI"], ["Modelo", "Cooper"], ["Ano", "2009"]]) fireEvent.change(within(janela).getByLabelText(campo), { target: { value } });
  fireEvent.click(within(janela).getByRole("button", { name: "Continuar" })); fireEvent.click(within(janela).getByRole("button", { name: "Adicionar" }));
  expect(await within(janela).findByText("A garagem está cheia: leva até 10 carros.")).toBeTruthy();
});
test("na loja há um terceiro passo, e um erro da API abre o passo do campo", async () => {
  aContas.obterConta.mockResolvedValue(conta("gerente", "stock:gerir")); aApi.obterGaragem.mockResolvedValue(pagina([DA_LOJA], RESUMO_LOJA));
  aApi.juntarViatura.mockRejectedValue(new ErroHttp("PEDIDO_INVALIDO", "Há campos por corrigir.", "x", [{ campo: "km", mensagem: "O máximo é 2.000.000 km." }]));
  mostrar(<Garagem />); fireEvent.click(await screen.findByRole("button", { name: "Adicionar carro" }));
  const janela = within(await screen.findByRole("dialog")), seguir = () => fireEvent.click(janela.getByRole("button", { name: "Continuar" })); await janela.findByLabelText("Marca");
  for (const [campo, value] of [["Marca", "MINI"], ["Modelo", "Cooper"], ["Ano", "2009"]]) fireEvent.change(janela.getByLabelText(campo), { target: { value } });
  seguir(); seguir(); expect(janela.getByRole("heading", { name: "No stand" })).toBeTruthy();
  fireEvent.click(janela.getByRole("switch", { name: "Não sei (Despesas)" })); fireEvent.click(janela.getByRole("button", { name: "Adicionar" }));
  expect(await janela.findByText("O máximo é 2.000.000 km.")).toBeTruthy(); expect(janela.getByRole("heading", { name: "Detalhes" })).toBeTruthy();
  expect(aApi.juntarViatura.mock.calls[0][0].loja).toMatchObject({ despesas: null, custoDia: null, precoCompra: null });
});
test("o vendedor vê a garagem da loja, mas não a muda", async () => {
  aContas.obterConta.mockResolvedValue(conta("vendedor")); aApi.obterGaragem.mockResolvedValue(pagina([DA_LOJA], RESUMO_LOJA)); aApi.obterViatura.mockResolvedValue(DA_LOJA); procura = "carro=v1";
  mostrar(<Garagem />);
  const aberta = await screen.findByRole("dialog", { name: "MINI Cooper" });
  expect(within(aberta).getByText("Lucro perdido desde a entrada")).toBeTruthy(); expect(within(aberta).getByText(/Só o responsável e os gerentes/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Alterar", hidden: true })).toBeNull(); expect(screen.queryByRole("button", { name: "Adicionar carro", hidden: true })).toBeNull(); expect(screen.queryByRole("button", { name: "Enviar ficheiro", hidden: true })).toBeNull();
});
test("o gerente envia o ficheiro do stock e vê em que ponto está", async () => {
  aContas.obterConta.mockResolvedValue(conta("gerente", "stock:gerir")); aApi.obterGaragem.mockResolvedValue(pagina([DA_LOJA], RESUMO_LOJA));
  aApi.enviarStock.mockResolvedValue([{ id: "e1", nome: "stock.csv", tamanho: 9, estado: "recebido", pessoa: "Ana Silva", criadoEm: new Date().toISOString(), mudouEm: new Date().toISOString() }]);
  mostrar(<Garagem />); fireEvent.click(await screen.findByRole("button", { name: "Enviar ficheiro" }));
  const janela = await screen.findByRole("dialog"), campo = within(janela).getByLabelText("Ficheiro do stock");
  fireEvent.change(campo, { target: { files: [new File(["x"], "foto.png")] } }); expect(await within(janela).findByText("Escolha um ficheiro XLSX, CSV ou ZIP.")).toBeTruthy(); expect(aApi.enviarStock).not.toHaveBeenCalled();
  fireEvent.change(campo, { target: { files: [new File(["marca;modelo"], "stock.csv")] } });
  expect(await within(janela).findByText("Recebido")).toBeTruthy(); expect(within(janela).getByText(/Enviado por Ana Silva/)).toBeTruthy();
});
test("no resultado, só se guarda um carro com modelo e ano, e só quem pode", async () => {
  aApi.guardarConsulta.mockResolvedValue(carro({ id: "v9" }));
  const { unmount } = mostrar(<><GuardarNaGaragem consulta="q1" carro={{ modelo: null, ano: 2009 }} /><GuardarNaGaragem consulta="q1" carro={{ modelo: "cooper", ano: 2009 }} /></>);
  fireEvent.click(await screen.findByRole("button", { name: "Guardar na garagem" }));
  expect((await screen.findByRole("link", { name: "Ver o carro" })).getAttribute("href")).toBe("/painel/garagem?carro=v9"); unmount();
  aContas.obterConta.mockResolvedValue(conta("vendedor")); mostrar(<GuardarNaGaragem consulta="q1" carro={{ modelo: "cooper", ano: 2009 }} />);
  await waitFor(() => expect(aContas.obterConta).toHaveBeenCalledTimes(2)); expect(screen.queryByRole("button")).toBeNull();
});
