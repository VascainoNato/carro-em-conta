import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { ErroHttp } from "@/lib/http";
import * as servico from "@/services/consulta.service";
import type { Consulta, ConsultaAvaliacao, ConsultaCalculadora, ConsultaComparacao } from "@/types/consulta.types";
import { reporSimulador, useSimuladorStore } from "@/stores/simulador.store";
import { lerFormulario, valoresDe } from "./useAvaliacao";
import { useConsultaGuardada } from "./useConsultaGuardada";
import { montarConsulta, montarNumeros, useConsultas } from "./useConsultas";
import { numeroEm, procurarConsultas, usePesquisaConsultas } from "./usePesquisaConsultas";

let endereco = "";
jest.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: jest.fn() }), useSearchParams: () => new URLSearchParams(endereco) }));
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
beforeEach(() => { jest.resetAllMocks(); endereco = ""; });

test("diz o carro, o preço de que se partiu e a resposta", () => {
  const v = montarConsulta(C, agora);
  expect([v.carro, limpo(v.detalhe), v.quando, v.rotulo, limpo(v.valor), v.veredicto?.tom]).toEqual(["Renault Clio de 2018", "85.000 km · Diesel · Preço pedido: 12.500,50 €", "Hoje, 09:05", "Preço de mercado", "13.200 €", "mau"]);
  expect(v.href).toBe("/comprar/particular?passo=resultado&consulta=um");
  const l = montarConsulta(LOJISTA, agora);
  expect([l.rotulo, limpo(l.valor), l.veredicto?.tom, l.href]).toEqual(["Anuncie por", "9.800 €", "atencao", "/vender/profissional?passo=resultado&consulta=dois"]);
  expect(montarConsulta({ ...C, mercado: null, veredicto: null }, agora).valor).toBe("Sem carros suficientes");
});
test("repetir preenche o formulário com o mesmo pedido", () => {
  expect(lerFormulario("comprar", "particular", valoresDe(C, [])).pedido).toEqual({ entrada: C.entrada, contas: null });
  expect(lerFormulario("vender", "lojista", valoresDe(LOJISTA, []), false, "comprado").pedido).toEqual({ entrada: LOJISTA.entrada, contas: LOJISTA.contas });
});
test("mostra as primeiras e depois todas", async () => {
  const lista = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ ...C, id }));
  api.obterConsultas.mockResolvedValue(lista);
  const { result } = montar(() => useConsultas(6));
  await waitFor(() => expect(result.current.linhas).toHaveLength(6));
  expect([result.current.total, result.current.porVer]).toEqual([7, 1]);
  act(() => result.current.verTodas()); expect(result.current.linhas).toHaveLength(7);
});
test("filtra por compra ou venda, e volta a tudo quando só resta um lado", async () => {
  api.obterConsultas.mockResolvedValue([C, LOJISTA]);
  const { result, cliente } = montar(() => useConsultas());
  await waitFor(() => expect(result.current.filtros.map((f) => f.rotulo)).toEqual(["Todas (2)", "Compra (1)", "Venda (1)"]));
  act(() => result.current.filtrar("vender"));
  expect(result.current.linhas.map((l) => l.id)).toEqual(["dois"]);
  act(() => { cliente.setQueryData(["consultas", "ana"], [C]); });
  await waitFor(() => expect(result.current.filtros).toEqual([]));
  expect([result.current.filtro, result.current.linhas.map((l) => l.id)]).toEqual(["todas", ["um"]]);
});
test("guarda só com sessão, e a consulta nova fica em primeiro", async () => {
  const { result, cliente } = montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() }));
  cliente.setQueryData(["consultas", "ana"], [LOJISTA, C]);
  api.guardarConsulta.mockResolvedValue(C);
  act(() => result.current.guardar({ tipo: "avaliacao", entrada: C.entrada, contas: null }));
  await waitFor(() => expect(cliente.getQueryData<Consulta[]>(["consultas", "ana"])?.map((c) => c.id)).toEqual(["um", "dois"]));
  act(() => { cliente.setQueryData(["conta"], null); });
  act(() => result.current.guardar({ tipo: "avaliacao", entrada: C.entrada, contas: null }));
  expect(api.guardarConsulta).toHaveBeenCalledTimes(1);
});
test("o endereço diz que consulta repetir", async () => {
  endereco = "passo=resultado&consulta=dois"; api.obterConsultas.mockResolvedValue([C, LOJISTA]);
  const { result } = montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() }));
  await waitFor(() => expect(result.current.escolhida?.id).toBe("dois"));
});
test("procura por marca, ano, combustível, operação, quilómetros e resposta, sem acentos", () => {
  const C3: ConsultaAvaliacao = { ...LOJISTA, id: "tres", entrada: { ...LOJISTA.entrada, marca: "Citroën", modelo: "c3", ano: 2014, km: 201800, combustivel: "gasolina" } };
  const ids = (t: string) => procurarConsultas(t, [C3, C], agora).map((v) => v.id);
  expect(ids("")).toEqual(["tres", "um"]);
  expect(ids("citroen C3")).toEqual(["tres"]);
  expect(ids("clio diesel")).toEqual(["um"]);
  expect(ids("vender")).toEqual(["tres"]);
  expect(ids("85000")).toEqual(["um"]);
  expect(ids("85.000")).toEqual(["um"]);
  expect(ids("caro")).toEqual(["um"]);
  // Primeiro quem o tem no nome do carro, mesmo que outra seja mais recente.
  expect(ids("2018")).toEqual(["um", "tres"]);
  expect(ids("201")).toEqual(["tres", "um"]);
  expect(ids("tesla")).toEqual([]);
});
test("a pesquisa só pede as consultas quando se abre, e diz porque não mostra nada", async () => {
  api.obterConsultas.mockResolvedValue([C]);
  const { result } = montar(() => usePesquisaConsultas());
  expect(api.obterConsultas).not.toHaveBeenCalled();
  act(() => result.current.mudar(true));
  expect(result.current.vazia).toBe("A carregar as suas consultas…");
  await waitFor(() => expect(result.current.linhas).toHaveLength(1));
  act(() => result.current.escrever("tesla"));
  expect([result.current.linhas.length, result.current.vazia]).toEqual([0, "Nenhuma consulta com “tesla”."]);
});
test("os números do painel contam só o que está guardado", () => {
  const antiga: Consulta = { ...LOJISTA, id: "tres", feitaEm: "2026-10-01T10:00:00.000Z", veredicto: { codigo: "compensa", mensagem: "Compensa" } };
  const { gerais, respostas } = montarNumeros([C, { ...LOJISTA, partilhadaEm: C.feitaEm }, antiga, { ...C, veredicto: null }], agora);
  expect(gerais.map((n) => [n.id, n.valor])).toEqual([["total", "4"], ["semana", "3"], ["partilhadas", "1"], ["por-partilhar", "3"]]);
  expect(gerais[0].detalhe).toBe("2 compras e 2 vendas");
  // As quatro respostas juntas dão sempre o total.
  expect(respostas.map((n) => [n.id, n.valor])).toEqual([["boas", "1"], ["medias", "1"], ["mas", "1"], ["sem-avaliacao", "1"]]);
  expect(montarNumeros([C], agora).respostas.map((n) => n.href)).toEqual([null, null, "/painel/consultas?ver=mas", null]);
});

const CALC: ConsultaCalculadora = { ...C, tipo: "calculadora", id: "calc", valor: 10900, veredicto: null, entrada: { ...C.entrada, preco: null }, contas: { perfil: "particular", operacao: "comprar", objetivo: 1500, reparacao: 0, preco: 12000, iva: false, desconto: 0.08, mediana: 13000 } };
const COMP: ConsultaComparacao = { tipo: "comparacao", id: "comp", numero: "TA-CCCC-3333", nome: null, feitaEm: C.feitaEm, partilhadaEm: null, modelos: [{ marca: "Renault", modelo: "clio", ano: 2020 }, { marca: "BMW", modelo: "serie 1", ano: null, combustivel: "diesel" }], resultados: [{ anuncios: 129, mediana: 12990 }, { anuncios: 0, mediana: null }] };

test("as contas da calculadora e as comparações também se leem na lista", () => {
  const a = montarConsulta(CALC, agora), b = montarConsulta(COMP, agora);
  expect([a.nome, limpo(a.detalhe), a.rotulo, limpo(a.valor), a.href]).toEqual(["Calculadora", "85.000 km · Diesel · Para comprar, como particular · Preço pedido: 12.000 €", "Pode pagar até", "10.900 €", "/avancado?passo=contas&consulta=calc"]);
  expect([b.nome, b.carro, limpo(b.detalhe), limpo(b.valor), b.href]).toEqual(["Comparação", "Renault Clio de 2020 e BMW Série 1", "Clio de 2020: 12.990 € · Série 1, Diesel: sem carros", "12.990 €", "/comparar?passo=resultado&consulta=comp"]);
  expect(montarNumeros([C, CALC, COMP, COMP], agora).gerais[0].detalhe).toBe("1 compra, 2 comparações e 1 cálculo");
  expect(procurarConsultas("comparar bmw", [CALC, COMP], agora).map((v) => v.id)).toEqual(["comp"]);
});
test("repetir as contas da calculadora repõe todos os valores", () => {
  reporSimulador(CALC.contas!);
  const s = useSimuladorStore.getState();
  expect([s.perfil, s.mediana, s.valores["particular-comprar"]]).toEqual(["particular", "13.000,00", { objetivo: "1.500,00", objetivoEm: "euros", reparacao: "", preco: "12.000,00", desconto: "8" }]);
});
test("cada página só abre as consultas do seu tipo, uma vez, quando tem o que precisa", async () => {
  endereco = "consulta=calc"; api.obterConsultas.mockResolvedValue([CALC, COMP]);
  const abrir = jest.fn();
  let pronto = false;
  const { result, rerender } = montar(() => ({ calc: useConsultaGuardada("calculadora", { pronto, abrir }), comp: useConsultaGuardada("comparacao", { pronto, abrir }) }));
  await waitFor(() => expect(result.current.calc.escolhida?.id).toBe("calc"));
  expect([result.current.calc.aProcurar, abrir.mock.calls.length]).toEqual([true, 0]);
  pronto = true; rerender(); rerender();
  expect([result.current.calc.aProcurar, result.current.comp.escolhida, abrir.mock.calls]).toEqual([false, undefined, [[CALC]]]);
});
test("o endereço escolhe a resposta, e só se oferecem escolhas que mudam a lista", async () => {
  endereco = "ver=medias"; api.obterConsultas.mockResolvedValue([C, { ...LOJISTA, partilhadaEm: C.feitaEm }, COMP]);
  const { result } = montar(() => useConsultas());
  await waitFor(() => expect(result.current.linhas.map((l) => [l.id, l.partilhada])).toEqual([["dois", true]]));
  expect(result.current.estados.map((e) => e.rotulo)).toEqual(["Todas (3)", "Respostas médias (1)", "Más respostas (1)", "Sem avaliação (1)", "Partilhadas (1)", "Não partilhadas (2)"]);
  act(() => result.current.filtrar("comprar"));
  expect([result.current.linhas.length, result.current.total]).toEqual([0, 3]);
});

test("com um nome próprio, o carro passa para a linha de baixo e a pesquisa encontra os dois", () => {
  const v = montarConsulta({ ...C, nome: "Carro do João" }, agora);
  expect([v.titulo, v.carro, v.numero]).toEqual(["Carro do João", "Renault Clio de 2018", "TA-7K4M-92QX"]);
  expect(limpo(v.detalhe)).toMatch(/^Renault Clio de 2018 · 85\.000 km/);
  const ids = (t: string) => procurarConsultas(t, [LOJISTA, { ...C, nome: "Carro do João" }], agora).map((x) => x.id);
  for (const t of ["joao", "clio joao", "TA-7K4M-92QX", "ta7k4m92qx", "7k4m-92qx", "7k4m92", "ta 7k4m"]) expect([t, ids(t)]).toEqual([t, ["um"]]);
});
test("só um número inteiro se pergunta à API", () => {
  expect([" ta 7k4m 92qx", "TA7K4M92QX", "TA-7K4M-92QX"].map(numeroEm)).toEqual(Array(3).fill("TA-7K4M-92QX"));
  expect(["mercedes", "TA-7K4M", "TA-0000-1111", "tabelauto1", ""].map(numeroEm)).toEqual(Array(5).fill(null));
});
test("o número de um colega procura-se na API, e o que não se pode ver é como se não existisse", async () => {
  api.obterConsultas.mockResolvedValue([C]); api.obterPorNumero.mockResolvedValueOnce({ ...LOJISTA, numero: "TA-DDDD-4444" }).mockRejectedValueOnce(new ErroHttp("NAO_ENCONTRADO", "Esta consulta já não existe.")).mockRejectedValueOnce(new ErroHttp("CONSULTA_CANCELADA", "x"));
  const { result } = montar(() => usePesquisaConsultas());
  act(() => { result.current.mudar(true); result.current.escrever("clio"); });
  await waitFor(() => expect(result.current.linhas).toHaveLength(1)); expect(api.obterPorNumero).not.toHaveBeenCalled();
  act(() => result.current.escrever("tadddd4444")); await waitFor(() => expect(result.current.linhas.map((l) => l.id)).toEqual(["dois"]));
  expect(api.obterPorNumero).toHaveBeenCalledWith("TA-DDDD-4444", expect.anything());
  act(() => result.current.escrever("TA-EEEE-5555")); await waitFor(() => expect(result.current.vazia).toBe("Nenhuma consulta com “TA-EEEE-5555”.")); expect(result.current.linhas).toEqual([]);
  act(() => result.current.escrever("TA-FFFF-6666")); await waitFor(() => expect(result.current.vazia).toMatch(/está cancelada/));
});
test("diz porque não abre a consulta do endereço, sem mostrar nada dela", async () => {
  const ver = (erro: Error) => { endereco = "passo=resultado&consulta=alheia"; api.obterConsultas.mockResolvedValue([C]); api.obterConsulta.mockRejectedValue(erro); return montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() })).result; };
  for (const [erro, motivo] of [[new ErroHttp("NAO_ENCONTRADO", "x"), "sem-acesso"], [new ErroHttp("PEDIDO_INVALIDO", "x"), "sem-acesso"], [new ErroHttp("CONSULTA_CANCELADA", "x"), "cancelada"], [new ErroHttp("CONSULTA_INDISPONIVEL", "x"), "indisponivel"], [new ErroHttp("SEM_SESSAO", "x"), "sem-sessao"], [new ErroHttp("API_INDISPONIVEL", "x"), "avaria"]] as const) {
    const r = ver(erro); expect(r.current.recusa).toBeNull();
    await waitFor(() => expect(r.current.recusa?.motivo).toBe(motivo)); expect([r.current.escolhida, r.current.aProcurar]).toEqual([undefined, false]);
  }
  const { result, cliente } = montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() }));
  act(() => { cliente.setQueryData(["conta"], null); }); await waitFor(() => expect(result.current.recusa?.motivo).toBe("sem-sessao"));
});
test("se o acesso for retirado com a consulta aberta, ela fecha", async () => {
  endereco = "consulta=dois"; api.obterConsultas.mockResolvedValue([C]); api.obterConsulta.mockResolvedValue(LOJISTA);
  const { result, cliente } = montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() }));
  await waitFor(() => expect(result.current.escolhida?.id).toBe("dois")); expect([result.current.atual, result.current.numero, result.current.recusa]).toEqual([null, "TA-BBBB-2222", null]);
  api.obterConsulta.mockRejectedValue(new ErroHttp("NAO_ENCONTRADO", "x")); act(() => { void cliente.invalidateQueries({ queryKey: ["consulta", "ana"] }); });
  await waitFor(() => expect(result.current.recusa?.motivo).toBe("sem-acesso")); expect(result.current.escolhida).toBeUndefined();
});
test("a consulta acabada de fazer já traz o número, e outra tira-o até ter o seu", async () => {
  api.guardarConsulta.mockResolvedValueOnce(C).mockReturnValue(new Promise(() => {}));
  const { result } = montar(() => useConsultaGuardada("avaliacao", { pronto: true, abrir: jest.fn() }));
  act(() => result.current.guardar({ tipo: "avaliacao", entrada: C.entrada, contas: null })); await waitFor(() => expect([result.current.atual, result.current.numero]).toEqual(["um", "TA-7K4M-92QX"]));
  act(() => result.current.guardar({ tipo: "avaliacao", entrada: { ...C.entrada, km: 1 }, contas: null })); expect([result.current.atual, result.current.numero]).toEqual([null, null]);
});
