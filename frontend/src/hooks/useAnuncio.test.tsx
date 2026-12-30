import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useSyncExternalStore, type ReactNode } from "react";
import { ErroHttp } from "@/lib/http";
import * as anuncios from "@/services/anuncioColado.service";
import * as avaliacoes from "@/services/avaliacao.service";
import * as consultas from "@/services/consulta.service";
import type { LeituraAnuncio } from "@/types/anuncioColado.types";
import type { Avaliacao, MarcaCatalogo } from "@/types/avaliacao.types";
import type { Consulta, ConsultaAnuncio } from "@/types/consulta.types";
import { useAnuncio, valoresDoAnuncio } from "./useAnuncio";
import { montarCancelada, montarConsulta } from "./useConsultas";

let endereco = "ver=anuncio";
const ouvintes = new Set<() => void>(), ouvir = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
const ir = (url: string) => { endereco = url.split("?")[1] ?? ""; ouvintes.forEach((f) => f()); };
jest.mock("next/navigation", () => ({ usePathname: () => "/comparar", useSearchParams: () => new URLSearchParams(useSyncExternalStore(ouvir, () => endereco)) }));
jest.mock("@/lib/viagem", () => ({ mostrou: () => {}, viajar: (_s: string, _d: string, fazer: () => void) => fazer() }));
jest.mock("@/services/anuncioColado.service"); jest.mock("@/services/avaliacao.service"); jest.mock("@/services/consulta.service");
const aLer = jest.mocked(anuncios.lerAnuncio), aAvaliar = jest.mocked(avaliacoes.avaliar), api = jest.mocked(consultas);

const CATALOGO: MarcaCatalogo[] = [{ marca: "Renault", modelos: [{ modelo: "clio", anuncios: 9, grupo: null, versao: null, parte: false }] }] as MarcaCatalogo[];
const LINK = "https://www.olx.pt/d/anuncio/renault-clio-IDx1.html";
const CARRO = { marca: "Renault", modelo: "clio", ano: 2018, km: 85000, combustivel: "diesel", caixa: null, preco: 9000 };
const LEITURA: LeituraAnuncio = { link: LINK, site: "olx.pt", encontrado: true, carro: CARRO, historia: null };
const AVALIACAO = { parecidos: 9, criterio: { anoMin: 2017, anoMax: 2019, kmMin: 0, kmMax: 1 }, precos: null, analise: null, intervalo: null, venda: null, faixas: [], porAno: [], porKm: [], veiculos: [], avisos: [], anuncio: null } as unknown as Avaliacao;
const ENTRADA = { operacao: "comprar", marca: "Renault", modelo: "clio", ano: 2018, km: 85000, combustivel: "diesel", caixa: null, preco: 9000, reparacao: 0 } as const;
const GUARDADA: ConsultaAnuncio = { id: "um", numero: "TA-7K4M-92QX", nome: null, tipo: "anuncio", link: LINK, entrada: ENTRADA, contas: null, mercado: 10000, valor: null, veredicto: { codigo: "bom-preco", mensagem: "Abaixo do mercado" }, feitaEm: "2026-12-26T10:00:00.000Z", partilhadaEm: null };

function montar(conta: object | null = { id: "ana" }) {
  const cliente = new QueryClient(); cliente.setQueryData(["conta"], conta);
  return renderHook(() => useAnuncio(), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider> });
}
type Hook = ReturnType<typeof montar>["result"];
const escrever = (r: Hook, campo: string, valor: string) => act(() => r.current.loja.getState().alterar(campo, valor)), avancar = (r: Hook) => act(() => r.current.loja.getState().avancar());
const erros = (r: Hook) => r.current.loja.getState().erros;
beforeEach(() => {
  jest.resetAllMocks(); endereco = "ver=anuncio";
  jest.mocked(avaliacoes.obterCatalogo).mockResolvedValue(CATALOGO); aLer.mockResolvedValue(LEITURA); aAvaliar.mockResolvedValue(AVALIACAO); api.guardarConsulta.mockResolvedValue(GUARDADA); api.guardarPendente.mockResolvedValue(null);
  jest.spyOn(window.history, "pushState").mockImplementation((_d, _t, url) => ir(String(url)));
});

test("um anúncio que já temos: confirma-se e vê-se o resultado, com o link a ir para a API e para o histórico", async () => {
  const { result } = montar(); await waitFor(() => expect(result.current.erro).toBeNull());
  avancar(result); expect(erros(result)).toMatchObject({ link: "Cole o link completo do anúncio." }); expect(aLer).not.toHaveBeenCalled();
  escrever(result, "link", LINK); await waitFor(() => expect(avaliacoes.obterCatalogo).toHaveBeenCalled()); await act(async () => {}); avancar(result);
  await waitFor(() => expect(result.current.passo).toBe("carro")); expect(endereco).toBe("ver=anuncio&passo=carro");
  expect(result.current.leitura?.titulo).toContain("Encontrámos");
  escrever(result, "km", "90.000"); avancar(result);
  await waitFor(() => expect(result.current.passo).toBe("resultado")); expect(endereco).toBe("ver=anuncio&passo=resultado");
  expect(aAvaliar).toHaveBeenCalledWith({ ...ENTRADA, km: 90000 }, LINK);
  expect(api.guardarConsulta).toHaveBeenCalledWith({ tipo: "anuncio", link: LINK, contas: null, entrada: { ...ENTRADA, km: 90000 } });
  expect(result.current.vista?.valor).toBe("Não foi possível fazer a comparação, por falta de dados"); expect(result.current.partilha).toMatchObject({ anuncio: LINK });
});
test("um anúncio que não temos pede o texto, que sai do ecrã depois de lido", async () => {
  aLer.mockResolvedValueOnce({ ...LEITURA, encontrado: false, carro: { ...CARRO, preco: null, km: null } }).mockResolvedValueOnce({ ...LEITURA, encontrado: false });
  const { result } = montar(); await act(async () => {});
  escrever(result, "link", LINK); avancar(result);
  await waitFor(() => expect(result.current.pedeTexto).toBe(true)); expect(result.current.passo).toBe("link"); expect(result.current.camposLink.map((c) => c.id)).toEqual(["link", "texto"]);
  escrever(result, "texto", "Renault Clio 912345678"); avancar(result);
  await waitFor(() => expect(result.current.passo).toBe("carro")); expect(aLer).toHaveBeenLastCalledWith({ link: LINK, texto: "Renault Clio 912345678" }, expect.anything());
  expect(JSON.stringify(result.current.loja.getState())).not.toContain("912345678");
  // Voltar atrás e continuar não perde o que já se corrigiu.
  escrever(result, "ano", "2017"); act(() => result.current.ir("link")); avancar(result); expect(result.current.passo).toBe("carro"); expect(aLer).toHaveBeenCalledTimes(2); expect(result.current.loja.getState().escrito).toMatchObject({ ano: "2017" });
  // Outro link começa de novo.
  act(() => result.current.ir("link")); escrever(result, "link", "https://x.pt/2"); expect(result.current.pedeTexto).toBe(false);
});
test("faltam dados: cada campo diz o que falta, e nunca se escolhem todos os modelos", async () => {
  aLer.mockResolvedValue({ ...LEITURA, carro: { marca: "Renault", modelo: null, ano: null, km: null, combustivel: null, caixa: null, preco: null } });
  const { result } = montar(); await act(async () => {}); escrever(result, "link", LINK); avancar(result); await waitFor(() => expect(result.current.passo).toBe("carro")); avancar(result);
  expect(Object.keys(erros(result) as object).sort()).toEqual(["ano", "grupo", "preco"]); expect(aAvaliar).not.toHaveBeenCalled();
  expect(JSON.stringify(result.current.grupos)).not.toContain("Todos os modelos");
  expect(valoresDoAnuncio({ carro: { ...CARRO, marca: null, modelo: null } }, CATALOGO)).toMatchObject({ marca: "", modelo: "", ano: "2018", preco: "9.000,00" });
});
test("o erro da API fica no campo do link", async () => {
  aLer.mockRejectedValue(new ErroHttp("PEDIDO_INVALIDO", "Há campos por corrigir.", "x", [{ campo: "link", mensagem: "Cole o link completo do anúncio." }]));
  const { result } = montar(); await act(async () => {}); escrever(result, "link", "clio"); avancar(result);
  await waitFor(() => expect(erros(result)).toMatchObject({ link: "Cole o link completo do anúncio." })); expect(result.current.erro).toBeNull();
});
test("sem sessão, a consulta fica guardada e não se pede o resultado", async () => {
  const { result } = montar(null); await act(async () => {}); escrever(result, "link", LINK); avancar(result); await waitFor(() => expect(result.current.passo).toBe("carro")); avancar(result);
  await waitFor(() => expect(result.current.guardada.aberta).toBe(true));
  expect(api.guardarPendente.mock.calls[0][0]).toEqual({ tipo: "anuncio", link: LINK, contas: null, entrada: ENTRADA }); expect(aAvaliar).not.toHaveBeenCalled();
});
test("uma consulta guardada abre com o que se viu, e pode-se alterar", async () => {
  endereco = "ver=anuncio&passo=resultado&consulta=um";
  api.obterConsulta.mockResolvedValue({ consulta: GUARDADA, propria: true }); api.obterVisto.mockResolvedValue({ avaliacao: AVALIACAO, simulacao: null });
  const { result } = montar(); await waitFor(() => expect(result.current.vista).not.toBeNull());
  expect([result.current.visto, result.current.numero]).toEqual([true, "TA-7K4M-92QX"]); expect(aAvaliar).not.toHaveBeenCalled(); expect(api.guardarConsulta).not.toHaveBeenCalled();
  act(() => result.current.ir("carro")); escrever(result, "preco", "8.000"); expect(result.current.passo).toBe("carro"); expect(result.current.loja.getState().escrito).toMatchObject({ link: LINK, marca: "Renault", preco: "8.000" });
});
test("na lista, tem o seu nome, a sua cor e o caminho para o resultado", () => {
  const v = montarConsulta(GUARDADA, new Date());
  expect([v.tipo, v.nome, v.href, v.veredicto]).toEqual(["anuncio", "Anúncio", "/comparar?ver=anuncio&passo=resultado&consulta=um", { tom: "bom", mensagem: "Abaixo do mercado" }]); expect(v.detalhe.replace(/\u00a0/g, " ")).toContain("Preço do anúncio: 9.000 €");
  expect(montarCancelada({ id: "um", numero: "TA", nome: null, tipo: "anuncio" as Consulta["tipo"], operacao: "comprar", carros: [ENTRADA], feitaEm: GUARDADA.feitaEm, canceladaEm: GUARDADA.feitaEm }, new Date()).tipo).toBe("anuncio");
});
