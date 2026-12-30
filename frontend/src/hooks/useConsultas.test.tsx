import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useSyncExternalStore, type ReactNode } from "react";
import { ErroHttp } from "@/lib/http";
import * as servico from "@/services/consulta.service";
import { usePaginacaoStore } from "@/stores/paginacao.store";
import type { Consulta, ConsultaAvaliacao, ConsultaCalculadora, ConsultaComparacao, ResumoConsultas } from "@/types/consulta.types";
import { reporSimulador, useSimuladorStore } from "@/stores/simulador.store";
import { lerFormulario, valoresDe } from "./useAvaliacao";
import { useConsultaGuardada } from "./useConsultaGuardada";
import { montarConsulta, montarNumeros, useConsultas } from "./useConsultas";
import { numeroEm, usePesquisaConsultas } from "./usePesquisaConsultas";

let endereco = "";
const ouvintes = new Set<() => void>(), ouvir = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
jest.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: jest.fn() }), useSearchParams: () => new URLSearchParams(useSyncExternalStore(ouvir, () => endereco)) }));
jest.mock("@/services/consulta.service");
const api = jest.mocked(servico);

const ANA = { id: "ana", nome: "Ana Silva", email: "ana@exemplo.pt", tipo: "particular", stand: null, morada: { rua: "Rua A, 1", codigoPostal: "1000-001", localidade: "Lisboa", concelho: { codigo: "1106", nome: "Lisboa", distrito: "Lisboa" } } };
const agora = new Date(2026, 11, 26, 15, 0);
const C: ConsultaAvaliacao = {
  tipo: "avaliacao", id: "um", numero: "TA-7K4M-92QX", nome: null, feitaEm: new Date(2026, 11, 26, 9, 5).toISOString(), partilhadaEm: null, mercado: 13200, valor: null, veredicto: { codigo: "caro", mensagem: "Caro" }, contas: null,
  entrada: { operacao: "comprar", marca: "Renault", modelo: "clio", ano: 2018, km: 85000, combustivel: "diesel", caixa: null, preco: 12500.5, reparacao: 0 },
};
const LOJISTA: ConsultaAvaliacao = { ...C, id: "dois", numero: "TA-BBBB-2222", valor: 9800, veredicto: { codigo: "so-se-baixar", mensagem: "Só se baixar" }, entrada: { ...C.entrada, operacao: "vender", preco: null }, contas: { operacao: "vender", objetivo: 1000, reparacao: 300, preco: 8000, iva: false } };
const limpo = (s: string) => s.replace(/\u00a0/g, " ");

function montar<T>(hook: () => T) {
  const cliente = new QueryClient();
  cliente.setQueryData(["conta"], ANA);
  return { cliente, ...renderHook(hook, { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider> }) };
}
const pagina = <T,>(itens: T[], total = itens.length, paginas = 1) => ({ itens, total, paginas });
const NADA = { total: 0, boas: 0, medias: 0, mas: 0, "sem-avaliacao": 0, partilhadas: 0, "por-partilhar": 0, semana: 0 };
const resumo = (tipos: Partial<Record<ResumoConsultas["tipos"][number]["tipo"], Partial<typeof NADA>>>, resto: Partial<ResumoConsultas> = {}): ResumoConsultas => {
  const lista = Object.entries(tipos).map(([tipo, n]) => ({ tipo: tipo as "comprar", ...NADA, ...n }));
  return { total: lista.reduce((n, x) => n + x.total, 0), canceladas: 0, tipos: lista, carros: [], ...resto };
};
beforeEach(() => {
  jest.resetAllMocks(); endereco = ""; usePaginacaoStore.setState({ porPagina: {}, paginas: {} });
  api.obterResumo.mockResolvedValue(resumo({ comprar: { total: 1 } }));
  jest.spyOn(window.history, "replaceState").mockImplementation((_d, _t, url) => { endereco = String(url).split("?")[1] ?? ""; ouvintes.forEach((f) => f()); });
});

test("diz o veículo, o preço de que se partiu e a resposta", () => {
  const v = montarConsulta(C, agora);
  expect([v.carro, limpo(v.detalhe), v.quando, v.rotulo, limpo(v.valor), v.veredicto?.tom]).toEqual(["Renault Clio de 2018", "85.000 km · Diesel · Preço pedido: 12.500,50 €", "Hoje, 09:05", "Preço de mercado", "13.200 €", "mau"]);
  expect(v.href).toBe("/comprar/particular?passo=resultado&consulta=um");
  const l = montarConsulta(LOJISTA, agora);
  expect([l.rotulo, limpo(l.valor), l.veredicto?.tom, l.href]).toEqual(["Preço a anunciar", "9.800 €", "atencao", "/vender/profissional?passo=resultado&consulta=dois"]);
  expect(montarConsulta({ ...C, mercado: null, veredicto: null }, agora).valor).toBe("Sem veículos suficientes");
});
test("repetir preenche o formulário com o mesmo pedido", () => {
  expect(lerFormulario("comprar", "particular", valoresDe(C, [])).pedido).toEqual({ entrada: C.entrada, contas: null });
  expect(lerFormulario("vender", "lojista", valoresDe(LOJISTA, []), false, "comprado").pedido).toEqual({ entrada: LOJISTA.entrada, contas: LOJISTA.contas });
});
test("pede uma página de cada vez, e o endereço diz qual", async () => {
  api.obterConsultas.mockImplementation(async (p) => pagina<Consulta>([{ ...C, id: `p${p.pagina}` }], 45, Math.ceil(45 / p.porPagina)));
  const { result } = montar(() => useConsultas()), pedida = () => api.obterConsultas.mock.lastCall?.[0];
  await waitFor(() => expect(result.current.linhas.map((l) => l.id)).toEqual(["p1"]));
  expect(pedida()).toEqual({ pagina: 1, porPagina: 20 }); expect(result.current.paginacao).toMatchObject({ pagina: 1, paginas: 3, total: 45, porPagina: 20 });
  act(() => result.current.paginacao.mudarPagina(3));
  // Enquanto a página nova não chega, continua a ver-se a anterior.
  expect([result.current.aMudar, result.current.linhas[0].id, endereco]).toEqual([true, "p1", "pagina=3"]);
  await waitFor(() => expect(result.current.linhas[0].id).toBe("p3"));
  // Com outra quantidade, volta à primeira.
  act(() => result.current.paginacao.mudarPorPagina(50));
  await waitFor(() => expect(result.current.aMudar).toBe(false));
  expect([pedida(), endereco]).toEqual([{ pagina: 1, porPagina: 50 }, ""]);
});
test("uma página que já não existe passa para a última, e um endereço inventado é a primeira", async () => {
  api.obterConsultas.mockImplementation(async (p) => pagina<Consulta>(p.pagina > 2 ? [] : [{ ...C, id: `p${p.pagina}` }], 30, 2));
  endereco = "pagina=9";
  const { result, unmount } = montar(() => useConsultas());
  await waitFor(() => expect(result.current.linhas.map((l) => l.id)).toEqual(["p2"])); expect(endereco).toBe("pagina=2"); unmount();
  for (const e of ["pagina=-1", "pagina=1.5", "pagina=abc", "tipo=x&ver=y"]) {
    endereco = e; const r = montar(() => useConsultas()); await waitFor(() => expect(r.result.current.linhas).toHaveLength(1));
    expect(api.obterConsultas.mock.lastCall?.[0]).toEqual({ pagina: 1, porPagina: 20 }); r.unmount();
  }
});
test("um endereço antigo com o tipo de consulta mostra todas", async () => {
  api.obterConsultas.mockResolvedValue(pagina<Consulta>([C, LOJISTA])); endereco = "tipo=vender";
  const { result } = montar(() => useConsultas());
  await waitFor(() => expect(result.current.linhas).toHaveLength(2));
  expect(api.obterConsultas.mock.lastCall?.[0]).toEqual({ pagina: 1, porPagina: 20 });
});
test("os filtros avançados vão no endereço e na API, e os números dos botões seguem-nos", async () => {
  const todas = resumo({ comprar: { total: 5, boas: 2 }, vender: { total: 3 } }), so = resumo({ comprar: { total: 1, boas: 1 } });
  api.obterResumo.mockImplementation(async (f = {}) => (Object.keys(f).length ? so : todas)); api.obterConsultas.mockResolvedValue(pagina<Consulta>([C]));
  const { result } = montar(() => useConsultas());
  await waitFor(() => expect(result.current.estados.map((e) => e.rotulo)).toEqual(["Todas (8)", "Boas respostas (2)"]));
  act(() => result.current.filtrarPor({ veiculo: "clio", kmMax: 90000 }));
  expect(endereco).toBe("veiculo=clio&kmMax=90000"); expect(api.obterResumo.mock.lastCall?.[0]).toEqual({ veiculo: "clio", kmMax: 90000 });
  await waitFor(() => expect(result.current.estados.map((e) => e.rotulo)).toEqual(["Todas (1)", "Boas respostas (1)"]));
  expect(api.obterConsultas.mock.lastCall?.[0]).toEqual({ veiculo: "clio", kmMax: 90000, pagina: 1, porPagina: 20 }); expect(result.current.total).toBe(8);
  // Os botões e os filtros avançados somam-se, e "Ver todas" tira tudo.
  act(() => result.current.verEstado("boas")); expect(endereco).toBe("ver=boas&veiculo=clio&kmMax=90000");
  act(() => result.current.tirarFiltros()); expect(endereco).toBe("");
});
test("guarda só com sessão, e as listas ficam por atualizar", async () => {
  const { result, cliente } = montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() })), lista = ["consultas", "ana", "lista", { pagina: 1, porPagina: 20 }];
  cliente.setQueryData(lista, pagina([C]));
  api.guardarConsulta.mockResolvedValue(C);
  act(() => result.current.guardar({ tipo: "avaliacao", entrada: C.entrada, contas: null }));
  await waitFor(() => expect(cliente.getQueryState(lista)?.isInvalidated).toBe(true));
  act(() => { cliente.setQueryData(["conta"], null); });
  act(() => result.current.guardar({ tipo: "avaliacao", entrada: C.entrada, contas: null }));
  expect(api.guardarConsulta).toHaveBeenCalledTimes(1);
});
test("o endereço diz que consulta repetir", async () => {
  endereco = "passo=resultado&consulta=dois"; api.obterConsulta.mockResolvedValue({ consulta: LOJISTA, propria: true });
  const { result } = montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() }));
  await waitFor(() => expect(result.current.escolhida?.id).toBe("dois")); expect(result.current.atual).toBe("dois");
});
test("a pesquisa só pergunta à API quando se abre e se para de escrever, e diz porque não mostra nada", async () => {
  api.procurarConsultas.mockImplementation(async (q) => (q === "clio" ? pagina<Consulta>([C], 134) : q ? pagina<Consulta>([]) : pagina<Consulta>([C, LOJISTA])));
  const { result } = montar(() => usePesquisaConsultas());
  expect(api.procurarConsultas).not.toHaveBeenCalled();
  act(() => result.current.mudar(true));
  expect(result.current.vazia).toBe("A carregar as suas consultas…");
  await waitFor(() => expect(result.current.linhas).toHaveLength(2)); expect(result.current.titulo).toBe("As últimas consultas");
  for (const t of ["c", "cl", "cli", "clio"]) act(() => result.current.escrever(t));
  await waitFor(() => expect(result.current.titulo).toBe("As primeiras 1 de 134 consultas. Escreva mais para encontrar a certa."));
  expect(api.procurarConsultas.mock.calls.map(([q]) => q)).toEqual(["", "clio"]);
  act(() => result.current.escrever("tesla"));
  await waitFor(() => expect([result.current.linhas.length, result.current.vazia]).toEqual([0, "Nenhuma consulta com “tesla”."]));
});
test("os números do painel são os que a API contou", () => {
  const { gerais, respostas } = montarNumeros(resumo({ comprar: { total: 2, mas: 1, "sem-avaliacao": 1, "por-partilhar": 2, semana: 2 }, vender: { total: 2, boas: 1, medias: 1, partilhadas: 1, "por-partilhar": 1, semana: 1 } }));
  expect(gerais.map((n) => [n.id, n.valor])).toEqual([["total", "4"], ["semana", "3"], ["partilhadas", "1"], ["por-partilhar", "3"]]);
  expect(gerais[0].detalhe).toBe("2 compras e 2 vendas");
  expect(respostas.map((n) => [n.id, n.valor])).toEqual([["boas", "1"], ["medias", "1"], ["mas", "1"], ["sem-avaliacao", "1"]]);
  expect(montarNumeros(resumo({ comprar: { total: 1, mas: 1 } })).respostas.map((n) => n.href)).toEqual([null, null, "/painel/consultas?ver=mas", null]);
});

const CALC: ConsultaCalculadora = { ...C, tipo: "calculadora", id: "calc", valor: 10900, veredicto: null, entrada: { ...C.entrada, preco: null }, contas: { perfil: "particular", operacao: "comprar", objetivo: 1500, reparacao: 0, preco: 12000, iva: false, desconto: 0.08, mediana: 13000 } };
const COMP: ConsultaComparacao = { tipo: "comparacao", id: "comp", numero: "TA-CCCC-3333", nome: null, feitaEm: C.feitaEm, partilhadaEm: null, modelos: [{ marca: "Renault", modelo: "clio", ano: 2020 }, { marca: "BMW", modelo: "serie 1", ano: null, combustivel: "diesel" }], resultados: [{ anuncios: 129, mediana: 12990 }, { anuncios: 0, mediana: null }] };

test("as contas da calculadora e as comparações também se leem na lista", () => {
  const a = montarConsulta(CALC, agora), b = montarConsulta(COMP, agora);
  expect([a.nome, limpo(a.detalhe), a.rotulo, limpo(a.valor), a.href]).toEqual(["Calculadora", "85.000 km · Diesel · Para comprar, como particular · Preço pedido: 12.000 €", "Preço máximo a pagar", "10.900 €", "/avancado?passo=contas&consulta=calc"]);
  expect([b.nome, b.carro, limpo(b.detalhe), limpo(b.valor), b.href]).toEqual(["Comparação", "Renault Clio de 2020 e BMW Série 1", "Clio de 2020: 12.990 € · Série 1, Diesel: sem veículos", "12.990 €", "/comparar?passo=resultado&consulta=comp"]);
  expect(montarNumeros(resumo({ comprar: { total: 1 }, comparar: { total: 2 }, calculadora: { total: 1 } })).gerais[0].detalhe).toBe("1 compra, 2 comparações e 1 cálculo");
});
test("repetir as contas da calculadora repõe todos os valores", () => {
  reporSimulador(CALC.contas!);
  const s = useSimuladorStore.getState();
  expect([s.perfil, s.mediana, s.valores["particular-comprar"]]).toEqual(["particular", "13.000,00", { objetivo: "1.500,00", objetivoEm: "euros", reparacao: "", preco: "12.000,00", desconto: "8" }]);
});
test("cada página só abre as consultas do seu tipo, uma vez, quando tem o que precisa", async () => {
  endereco = "consulta=calc"; api.obterConsulta.mockResolvedValue({ consulta: CALC, propria: true });
  const abrir = jest.fn();
  let pronto = false;
  const { result, rerender } = montar(() => ({ calc: useConsultaGuardada("calculadora", { pronto, abrir }), comp: useConsultaGuardada("comparacao", { pronto, abrir }) }));
  await waitFor(() => expect(result.current.calc.escolhida?.id).toBe("calc"));
  expect([result.current.calc.aProcurar, abrir.mock.calls.length]).toEqual([true, 0]);
  pronto = true; rerender(); rerender();
  expect([result.current.calc.aProcurar, result.current.comp.escolhida, abrir.mock.calls]).toEqual([false, undefined, [[CALC]]]);
});
test("o endereço escolhe a resposta, e só se oferecem escolhas que mudam a lista", async () => {
  endereco = "ver=medias"; api.obterConsultas.mockImplementation(async (p) => pagina<Consulta>(p.ver === "medias" ? [{ ...LOJISTA, partilhadaEm: C.feitaEm }] : []));
  api.obterResumo.mockResolvedValue(resumo({ comprar: { total: 1, mas: 1, "por-partilhar": 1, semana: 1 }, vender: { total: 1, medias: 1, partilhadas: 1, semana: 1 }, comparar: { total: 1, "sem-avaliacao": 1, "por-partilhar": 1, semana: 1 } }));
  const { result } = montar(() => useConsultas());
  await waitFor(() => expect(result.current.linhas.map((l) => [l.id, l.partilhada])).toEqual([["dois", true]])); expect(api.obterConsultas.mock.lastCall?.[0]).toMatchObject({ ver: "medias" });
  await waitFor(() => expect(result.current.estados.map((e) => e.rotulo)).toEqual(["Todas (3)", "Respostas médias (1)", "Más respostas (1)", "Sem avaliação (1)", "Partilhadas (1)", "Não partilhadas (2)"]));
});

test("com um nome próprio, o veículo passa para a linha de baixo", () => {
  const v = montarConsulta({ ...C, nome: "Veículo do João" }, agora);
  expect([v.titulo, v.carro, v.numero]).toEqual(["Veículo do João", "Renault Clio de 2018", "TA-7K4M-92QX"]);
  expect(limpo(v.detalhe)).toMatch(/^Renault Clio de 2018 · 85\.000 km/);
});
test("só um número inteiro se pergunta à API", () => {
  expect([" ta 7k4m 92qx", "TA7K4M92QX", "TA-7K4M-92QX"].map(numeroEm)).toEqual(Array(3).fill("TA-7K4M-92QX"));
  expect(["mercedes", "TA-7K4M", "TA-0000-1111", "tabelauto1", ""].map(numeroEm)).toEqual(Array(5).fill(null));
});
test("o número de um colega procura-se na API, e o que não se pode ver é como se não existisse", async () => {
  api.procurarConsultas.mockImplementation(async (q) => pagina<Consulta>(q === "clio" ? [C] : [])); api.obterPorNumero.mockResolvedValueOnce({ ...LOJISTA, numero: "TA-DDDD-4444" }).mockRejectedValueOnce(new ErroHttp("NAO_ENCONTRADO", "Esta consulta já não existe.")).mockRejectedValueOnce(new ErroHttp("CONSULTA_CANCELADA", "x"));
  const { result } = montar(() => usePesquisaConsultas());
  act(() => { result.current.mudar(true); result.current.escrever("clio"); });
  await waitFor(() => expect(result.current.linhas.map((l) => l.id)).toEqual(["um"])); expect(api.obterPorNumero).not.toHaveBeenCalled();
  act(() => result.current.escrever("tadddd4444")); await waitFor(() => expect(result.current.linhas.map((l) => l.id)).toEqual(["dois"]));
  expect(api.obterPorNumero).toHaveBeenCalledWith("TA-DDDD-4444", expect.anything());
  act(() => result.current.escrever("TA-EEEE-5555")); await waitFor(() => expect(result.current.vazia).toBe("Nenhuma consulta com “TA-EEEE-5555”.")); expect(result.current.linhas).toEqual([]);
  act(() => result.current.escrever("TA-FFFF-6666")); await waitFor(() => expect(result.current.vazia).toMatch(/está cancelada/));
});
test("diz porque não abre a consulta do endereço, sem mostrar nada dela", async () => {
  const ver = (erro: Error) => { endereco = "passo=resultado&consulta=alheia"; api.obterConsulta.mockRejectedValue(erro); return montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() })).result; };
  for (const [erro, motivo] of [[new ErroHttp("NAO_ENCONTRADO", "x"), "sem-acesso"], [new ErroHttp("PEDIDO_INVALIDO", "x"), "sem-acesso"], [new ErroHttp("CONSULTA_CANCELADA", "x"), "cancelada"], [new ErroHttp("CONSULTA_INDISPONIVEL", "x"), "indisponivel"], [new ErroHttp("SEM_SESSAO", "x"), "sem-sessao"], [new ErroHttp("API_INDISPONIVEL", "x"), "avaria"]] as const) {
    const r = ver(erro); expect(r.current.recusa).toBeNull();
    await waitFor(() => expect(r.current.recusa?.motivo).toBe(motivo)); expect([r.current.escolhida, r.current.aProcurar]).toEqual([undefined, false]);
  }
  const { result, cliente } = montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() }));
  act(() => { cliente.setQueryData(["conta"], null); }); await waitFor(() => expect(result.current.recusa?.motivo).toBe("sem-sessao"));
});
test("se o acesso for retirado com a consulta aberta, ela fecha", async () => {
  endereco = "consulta=dois"; api.obterConsulta.mockResolvedValue({ consulta: LOJISTA, propria: false });
  const { result, cliente } = montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() }));
  await waitFor(() => expect(result.current.escolhida?.id).toBe("dois")); expect([result.current.atual, result.current.numero, result.current.recusa]).toEqual([null, "TA-BBBB-2222", null]);
  // Uma falha de rede não a tira do ecrã.
  api.obterConsulta.mockRejectedValueOnce(new ErroHttp("API_INDISPONIVEL", "x")); await act(() => cliente.invalidateQueries({ queryKey: ["consulta", "ana"] })); expect(result.current.escolhida?.id).toBe("dois");
  api.obterConsulta.mockRejectedValue(new ErroHttp("NAO_ENCONTRADO", "x")); act(() => { void cliente.invalidateQueries({ queryKey: ["consulta", "ana"] }); });
  await waitFor(() => expect(result.current.recusa?.motivo).toBe("sem-acesso")); expect(result.current.escolhida).toBeUndefined();
});
test("a consulta acabada de fazer já traz o número, e outra tira-o até ter o seu", async () => {
  api.guardarConsulta.mockResolvedValueOnce(C).mockReturnValue(new Promise(() => {}));
  const { result } = montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() }));
  act(() => result.current.guardar({ tipo: "avaliacao", entrada: C.entrada, contas: null })); await waitFor(() => expect([result.current.atual, result.current.numero]).toEqual(["um", "TA-7K4M-92QX"]));
  act(() => result.current.guardar({ tipo: "avaliacao", entrada: { ...C.entrada, km: 1 }, contas: null })); expect([result.current.atual, result.current.numero]).toEqual([null, null]);
});
