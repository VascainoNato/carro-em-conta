import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PaginaMercado } from "@/app/painel/mercado/mercado";
import { paginasDoPainel } from "@/components/menu/paginas";
import { Preferencias } from "@/components/conta/Preferencias";
import { CartaoMercado } from "@/components/mercado/CartaoMercado";
import { MercadoZona } from "@/components/mercado/MercadoZona";
import { VAZIO } from "@/hooks/useAvaliacao";
import { lerAviso } from "@/hooks/useNovoAviso";
import { etiquetasZona, lerFiltrosZona, NADA, semFiltro } from "@/lib/filtrosZona";
import { montarAviso } from "@/lib/notificacoes";
import { montarAvisoMercado, montarEvolucao, montarLinhas } from "@/lib/vistaZona";
import * as avaliacoes from "@/services/avaliacao.service";
import * as contas from "@/services/conta.service";
import * as preferencias from "@/services/preferencias.service";
import * as api from "@/services/zona.service";
import { reporZona } from "@/stores/zona.store";
import type { Conta } from "@/types/conta.types";
import type { AssuntoAviso } from "@/types/notificacao.types";
import type { AvisoMercado, LinhaZona, MercadoZona as Dados } from "@/types/zona.types";

let procura = "";
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/painel/mercado", useSearchParams: () => new URLSearchParams(procura) }));
jest.mock("@/services/conta.service"); jest.mock("@/services/zona.service"); jest.mock("@/services/avaliacao.service"); jest.mock("@/services/preferencias.service"); jest.mock("@/services/solicitacao.service");
const aApi = jest.mocked(api), aContas = jest.mocked(contas), aPreferencias = jest.mocked(preferencias);
const conta = (permissoes: string[] = ["mercado:ver"]) => ({ id: "c1", nome: "Gil", email: "gil@exemplo.pt", tipo: "gerente", stand: null, loja: { id: "l", nome: "Auto" }, morada: { rua: "Rua A", codigoPostal: "4050-262", localidade: "Porto", concelho: { codigo: "1312", nome: "Porto", distrito: "Porto" } }, permissoes }) as unknown as Conta;
const linha = (modelo: string, l: Partial<LinhaZona> = {}): LinhaZona => ({ marca: "Renault", modelo, anuncios: 40, mediana: 9000, antes: null, saidas: 12, diasSair: 8, parado: 20, ...l });
const DADOS: Dados = { zona: "Porto", zonas: [{ grupo: "sua", zonas: ["Porto"] }, { grupo: "conjuntos", zonas: ["Portugal inteiro", "Continente"] }, { grupo: "ilhas", zonas: ["Madeira", "Açores"] }, { grupo: "distritos", zonas: ["Aveiro"] }], dias: 30, atualizado: "2026-12-28", listas: [{ lista: "mais", disponivelEm: null, linhas: [linha("clio"), linha("megane", { anuncios: 20, mediana: null, diasSair: null })] }, { lista: "depressa", disponivelEm: "2027-01-23", linhas: [] }, { lista: "descidas", disponivelEm: null, linhas: [linha("clio", { antes: 10_000 })] }, { lista: "subidas", disponivelEm: null, linhas: [] }] };
const AVISO: AvisoMercado = { id: "a1", zona: "Porto", marca: "Renault", modelo: "clio", anoMin: 2017, anoMax: null, kmMax: 90_000, precoMax: 9500, combustivel: "diesel", caixa: null, criadoEm: "2026-12-28T10:00:00Z", novos: 2 };
const EVOLUCAO = [{ dia: "2026-12-01", mediana: 9000, anuncios: 12 }, { dia: "2026-12-10", mediana: null, anuncios: 2 }, { dia: "2026-12-28", mediana: 8500, anuncios: 15 }];
const liso = <T,>(x: T): T => JSON.parse(JSON.stringify(x).replaceAll("\u00a0", " "));
const mostrar = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

beforeEach(() => { jest.clearAllMocks(); Element.prototype.scrollIntoView = jest.fn(); procura = ""; reporZona(); aContas.obterConta.mockResolvedValue(conta()); aApi.obterZona.mockResolvedValue(DADOS); aApi.obterAvisos.mockResolvedValue([]); jest.mocked(avaliacoes.obterCatalogo).mockResolvedValue([{ marca: "Renault", modelos: [{ modelo: "clio", anuncios: 9, grupo: null, versao: null }] }]); });

test("cada linha traz os números, sem repetir o que está em destaque, e a barra compara com a maior", () => {
  const [clio, megane] = liso(montarLinhas("mais", DADOS.listas[0].linhas)); expect([clio.destaque, clio.largura, megane.largura]).toEqual(["40 anúncios", 100, 50]);
  expect(clio.dados).toEqual([{ rotulo: "Preço mediano", valor: "9.000 €" }, { rotulo: "Até sair", valor: "8 dias" }, { rotulo: "Saídas", valor: "12" }]);
  expect(megane.dados.slice(0, 2).map((d) => d.valor)).toEqual(["Sem dados", "Sem dados"]);
  const [desceu] = liso(montarLinhas("descidas", [linha("clio", { antes: 10_000 })])); expect(desceu.destaque).toBe("−10,0%"); expect(desceu.dados[2]).toEqual({ rotulo: "Antes", valor: "10.000 €" });
});
test("mudar de lista mostra a outra e, sem dias de recolha, diz a partir de quando", async () => {
  mostrar(<MercadoZona />); expect(await screen.findByRole("heading", { name: "Mais anunciados: Porto" })).toBeInTheDocument(); expect(screen.getByText("Renault Megane")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: "Saem depressa" })); expect(screen.getByText(/Os primeiros dados aparecem a 23\/01\/2027/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: "Subidas de preço" })); expect(screen.getByText(/subiu neste período/)).toBeInTheDocument();
  const zona = screen.getByLabelText("Zona"); expect(zona).toHaveValue("distrito"); expect([...zona.querySelectorAll("optgroup")].map((g) => [g.label, g.querySelectorAll("option").length])).toEqual([["A zona do stand", 1], ["Conjuntos", 2], ["Ilhas", 2], ["Outros distritos", 1]]);
  fireEvent.change(zona, { target: { value: "Madeira" } }); await waitFor(() => expect(aApi.obterZona.mock.calls.at(-1)![0]).toEqual({ zona: "Madeira", dias: "30" }));
});
test("cada filtro liga-se com a roda, só segue ao aplicar e remove-se na etiqueta", async () => {
  mostrar(<MercadoZona />); fireEvent.click(await screen.findByRole("button", { name: "Filtros avançados" })); const pedidos = aApi.obterZona.mock.calls.length, ultimo = () => aApi.obterZona.mock.calls.at(-1)![0];
  const painel = within(screen.getByRole("form", { name: "Filtros avançados" })), ligar = (nome: string) => fireEvent.click(painel.getByRole("switch", { name: nome })), aplicar = () => fireEvent.click(painel.getByRole("button", { name: "Aplicar filtros" }));
  expect(painel.queryByLabelText("Marca")).toBeNull(); ligar("Marca e modelo"); ligar("Preço"); aplicar(); expect(painel.getByText("Escolha a marca.")).toBeInTheDocument(); expect(painel.getByText("Indique pelo menos um dos preços.")).toBeInTheDocument(); expect(aApi.obterZona).toHaveBeenCalledTimes(pedidos);
  await painel.findByRole("option", { name: "Renault" }); fireEvent.change(painel.getByLabelText("Marca"), { target: { value: "Renault" } }); expect(painel.getByLabelText("Modelo")).toHaveValue("*"); fireEvent.change(painel.getByLabelText("Até"), { target: { value: "9500" } }); aplicar();
  await waitFor(() => expect(ultimo()).toEqual({ zona: "distrito", dias: "30", marca: "Renault", precoMax: 9500 }));
  fireEvent.click(screen.getByRole("button", { name: /^Remover o filtro Preço/ })); await waitFor(() => expect(ultimo()).toEqual({ zona: "distrito", dias: "30", marca: "Renault" })); expect(painel.getByRole("switch", { name: "Preço" })).not.toBeChecked();
  fireEvent.click(painel.getByRole("button", { name: "Limpar" })); expect(screen.queryByRole("button", { name: /^Remover o filtro/ })).toBeNull();
});
test("os filtros leem-se em texto, e um intervalo ao contrário não segue", () => {
  const v = { ...NADA, anoLigado: "sim", anoMin: "2020", anoMax: "2018", km: "" }; expect(lerFiltrosZona(v)).toEqual({ erros: { anoMax: "Tem de ser igual ou maior do que o primeiro." } }); expect(lerFiltrosZona({ ...v, anoLigado: "" }).filtros).toEqual({});
  const f = { marca: "Renault", modelo: "clio", combustivel: "diesel", anoMin: 2018, kmMax: 90_000, precoMin: 5000, precoMax: 9000 };
  expect(liso(etiquetasZona(f)).map((e) => e.texto)).toEqual(["Renault Clio", "Combustível: Diesel", "Ano: a partir de 2018", "Quilómetros: até 90.000 km", "Preço: 5.000 € a 9.000 €"]); expect(semFiltro(f, "carro")).not.toHaveProperty("modelo");
});
test("um aviso a partir de uma linha já traz o veículo", async () => {
  aApi.criarAviso.mockResolvedValue([AVISO]); mostrar(<MercadoZona />);
  fireEvent.click(await screen.findByRole("button", { name: "Criar aviso para Renault Clio. Desligado" })); const janela = within(await screen.findByRole("dialog"));
  await waitFor(() => expect(janela.getByLabelText("Modelo")).toHaveValue("Clio")); fireEvent.click(janela.getByRole("button", { name: "Criar" }));
  await waitFor(() => expect(aApi.criarAviso.mock.calls[0][0]).toEqual({ zona: "distrito", marca: "Renault", modelo: "clio", anoMin: null, anoMax: null, kmMax: null, precoMax: null, combustivel: null, caixa: null }));
  expect(await screen.findByText(/^Aviso criado\. /)).toBeInTheDocument(); expect(screen.getByText("2 anúncios novos")).toBeInTheDocument();
  // A chave desse carro fica ligada, e só a dele. Desligá-la pede confirmação.
  expect(screen.getByRole("button", { name: "Criar aviso para Renault Megane. Desligado" })).toBeInTheDocument(); fireEvent.click(await screen.findByRole("button", { name: "Aviso criado para Renault Clio. Ligado. Desligar" }));
  expect(await screen.findByText("Deixa de receber notificações de Renault Clio (Porto).")).toBeInTheDocument(); expect(aApi.eliminarAviso).not.toHaveBeenCalled();
  aApi.eliminarAviso.mockResolvedValue([]); fireEvent.click(screen.getByRole("button", { name: "Eliminar" })); expect(await screen.findByRole("button", { name: "Criar aviso para Renault Clio. Desligado" })).toBeInTheDocument();
});
test("sem veículo não se cria, e os anos têm de vir por ordem", () => {
  expect(lerAviso(VAZIO, "distrito").erros).toEqual({ marca: "Escolha a marca." });
  const v = { ...VAZIO, marca: "Renault", grupo: "Clio", modelo: "clio", anoMin: "2020", anoMax: "2018", kmMax: "" }; expect(lerAviso(v, "distrito")).toEqual({ erros: { anoMax: "Indique um ano igual ou posterior ao primeiro." } });
  expect(lerAviso({ ...v, anoMax: "", preco: "9.500", kmMax: "90.000" }, "continente").pedido).toMatchObject({ zona: "continente", anoMin: 2020, anoMax: null, kmMax: 90_000, precoMax: 9500 });
  expect(liso(montarAvisoMercado(AVISO)).etiquetas.map((e) => e.texto)).toEqual(["Porto", "Desde 2017", "Até 90.000 km", "Até 9.500 €", "Diesel"]);
});
test("o aviso do endereço abre os anúncios no próprio cartão, e elimina-se nos três pontos depois de confirmar", async () => {
  procura = "aviso=a1"; aApi.obterAvisos.mockResolvedValue([AVISO]); aApi.abrirAviso.mockResolvedValue({ ...AVISO, evolucao: EVOLUCAO, anuncios: [{ id: "1", modelo: "clio", versao: null, ano: 2018, km: 80_000, combustivel: null, caixa: null, preco: 8500, baixou: 0, diasAnunciado: 1, diasMinimo: false, fonte: "olx", url: "https://x.pt/1" }] });
  mostrar(<MercadoZona />); expect(await screen.findByRole("link", { name: "Ver anúncio" })).toHaveAttribute("href", "https://x.pt/1"); expect(screen.getByText("2018 · 80.000 km")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).toBeNull(); fireEvent.click(screen.getByRole("button", { name: "Ações para o aviso de Renault Clio, Porto" })); expect(await screen.findByRole("menuitem", { name: "Fechar a evolução" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("menuitem", { name: "Eliminar aviso" })); expect(aApi.eliminarAviso).not.toHaveBeenCalled(); expect(await screen.findByText("Deixa de receber notificações de Renault Clio (Porto).")).toBeInTheDocument();
});
test("a evolução mostra o preço ou os anúncios, e salta os dias sem preço", async () => {
  const preco = liso(montarEvolucao({ evolucao: EVOLUCAO, precoMax: null }, "preco")), quantos = montarEvolucao({ evolucao: EVOLUCAO, precoMax: null }, "anuncios");
  expect(preco.linha!.pontos.map((p) => [p.valor, p.detalhe])).toEqual([["9.000 €", "12 anúncios"], ["8.500 €", "15 anúncios"]]); expect(preco.nota).toBeNull(); expect(quantos.linha!.pontos.map((p) => p.valor)).toEqual(["12", "2", "15"]);
  expect(montarEvolucao({ evolucao: EVOLUCAO.slice(0, 2), precoMax: 9500 }, "preco")).toMatchObject({ linha: null, nota: "A evolução aparece quando houver dois dias com três anúncios ou mais." });
  procura = "aviso=a1"; aApi.obterAvisos.mockResolvedValue([AVISO]); aApi.abrirAviso.mockResolvedValue({ ...AVISO, evolucao: EVOLUCAO, anuncios: [] }); mostrar(<MercadoZona />);
  expect(await screen.findByText("Evolução do preço mediano")).toBeInTheDocument(); expect(screen.getByText(/também os que passam o máximo do aviso/)).toBeInTheDocument(); fireEvent.click(screen.getByRole("radio", { name: "Anúncios" })); expect(screen.getByText("Evolução do número de anúncios")).toBeInTheDocument();
});
test("um particular vê a sua zona e as suas solicitações, e o Mercado só aparece uma vez no menu", async () => {
  const ana = { ...conta(["mercado:ver", "solicitacoes:fazer"]), tipo: "particular", loja: null } as Conta; aContas.obterConta.mockResolvedValue(ana); const { unmount } = mostrar(<PaginaMercado />);
  expect(await screen.findByRole("heading", { name: "Mais anunciados: Porto" })).toBeInTheDocument(); expect(screen.getByLabelText("Zona").querySelector("optgroup")!.label).toBe("A sua zona"); expect(screen.getByRole("radio", { name: "Solicitações" })).not.toBeChecked(); unmount();
  procura = "ver=solicitacoes"; mostrar(<PaginaMercado />); expect(await screen.findByRole("heading", { level: 1, name: "Solicitações" })).toBeInTheDocument(); expect(screen.queryByRole("heading", { level: 1, name: "Mercado da zona" })).toBeNull();
  const paginas = paginasDoPainel(ana, "/painel").flatMap((g) => g.paginas.map((p) => p.nome)); expect(paginas.filter((n) => n === "Mercado")).toHaveLength(1);
});
test("com muitos avisos há páginas, e o de uma notificação abre na página dele", async () => {
  const muitos = Array.from({ length: 12 }, (_, i) => ({ ...AVISO, id: `a${i}`, zona: `Zona ${i}` })); procura = "aviso=a11"; aApi.obterAvisos.mockResolvedValue(muitos); aApi.abrirAviso.mockResolvedValue({ ...muitos[11], evolucao: [], anuncios: [] });
  mostrar(<MercadoZona />); expect(await screen.findByRole("button", { name: "Ações para o aviso de Renault Clio, Zona 11" })).toBeInTheDocument(); expect(screen.getByText("11 a 12")).toBeInTheDocument(); expect(screen.getAllByRole("button", { name: /^Ações para o aviso/ })).toHaveLength(2);
  fireEvent.click(within(screen.getByRole("navigation", { name: "Páginas: avisos" })).getByRole("button", { name: "Página 1" })); expect(screen.getAllByRole("button", { name: /^Ações para o aviso/ })).toHaveLength(10);
});
test("sem anúncios novos ainda se vê a evolução, e um aviso que já não existe é dito", async () => {
  procura = "aviso=outro"; aApi.obterAvisos.mockResolvedValue([{ ...AVISO, novos: 0 }]); mostrar(<MercadoZona />);
  expect(await screen.findByText("O aviso que abriu já não existe.")).toBeInTheDocument(); expect(screen.getByText("Sem anúncios novos")).toBeInTheDocument(); expect(aApi.abrirAviso).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /^Ações para o aviso/ })); expect((await screen.findAllByRole("menuitem")).map((m) => m.textContent)).toEqual(["Ver evolução e anúncios", "Eliminar aviso"]);
});
test("o painel mostra três modelos a quem gere, e nada aos outros", async () => {
  const { unmount } = mostrar(<CartaoMercado />); expect(await screen.findByText("Mercado da zona: Porto")).toBeInTheDocument(); expect(screen.getByText("Mais anunciados")).toBeInTheDocument(); unmount(); aApi.obterZona.mockClear();
  aContas.obterConta.mockResolvedValue(conta([])); const { container } = mostrar(<CartaoMercado />); await waitFor(() => expect(aContas.obterConta).toHaveBeenCalledTimes(2)); expect(container).toBeEmptyDOMElement(); expect(aApi.obterZona).not.toHaveBeenCalled();
});
test("o resumo desliga-se nas preferências, e os avisos leem-se no sino", async () => {
  aPreferencias.obterPreferencias.mockResolvedValue({ stands: null, resumo: true, pedidos: null }); aPreferencias.mudarPreferencias.mockResolvedValue({ stands: null, resumo: false, pedidos: null });
  mostrar(<Preferencias />); fireEvent.click(await screen.findByRole("switch")); await waitFor(() => expect(aPreferencias.mudarPreferencias.mock.calls[0][0]).toEqual({ resumo: false })); expect(screen.queryByText("Partilhar com stands da zona")).toBeNull();
  const ler = (a: AssuntoAviso) => liso(montarAviso({ ...a, id: 1, pessoa: null, loja: "Auto", criadaEm: "2026-12-28T08:00:00Z", lida: false }, new Date("2026-12-28T09:00:00Z")));
  expect(ler({ tipo: "mercado-aviso", dados: { aviso: "a1", carro: "Renault Clio", zona: "Porto", total: 2, precoDe: 8000, precoAte: 9400 } })).toMatchObject({ sinal: "informacao", texto: "Renault Clio, Porto: 2 anúncios novos, de 8.000 € a 9.400 €.", href: "/painel/mercado?aviso=a1" });
  expect(ler({ tipo: "resumo-semanal", dados: { zona: "Porto", parados: { total: 2, carros: [] }, acima: { total: 0, carros: [] }, depressa: [{ carro: "Renault Clio", dias: 8, saidas: 12 }] } }).texto).toBe("2 veículos há 30 dias ou mais no stand. Saem depressa na zona (Porto): Renault Clio.");
});
