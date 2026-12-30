import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ConsultaRecusada } from "@/components/consultas/ConsultaRecusada";
import { HistoricoConsultas } from "@/components/consultas/HistoricoConsultas";
import { ErroHttp } from "@/lib/http";
import * as servico from "@/services/consulta.service";
import * as links from "@/services/partilha.service";
import { useCabecalhoStore } from "@/stores/cabecalho.store";
import { reporConsultas } from "@/stores/painel.store";
import type { AcessosConsulta, ConsultaAvaliacao, ConsultaCancelada } from "@/types/consulta.types";

jest.mock("next/navigation", () => ({ usePathname: () => "/painel/consultas", useRouter: () => ({ push: jest.fn() }), useSearchParams: () => new URLSearchParams() }));
jest.mock("@/services/consulta.service");
jest.mock("@/services/partilha.service");
const api = jest.mocked(servico);

const ANA = { id: "ana", nome: "Ana Silva", email: "ana@exemplo.pt", tipo: "particular", stand: null, loja: null, morada: { rua: "Rua A, 1", codigoPostal: "1000-001", localidade: "Lisboa", concelho: { codigo: "1106", nome: "Lisboa", distrito: "Lisboa" } } };
const C: ConsultaAvaliacao = {
  tipo: "avaliacao", id: "um", numero: "TA-7K4M-92QX", nome: null, feitaEm: "2026-12-26T09:05:00.000Z", partilhadaEm: null, mercado: 13200, valor: null, veredicto: null, contas: null,
  entrada: { operacao: "comprar", marca: "Renault", modelo: "clio", ano: 2018, km: 85000, combustivel: null, caixa: null, preco: null, reparacao: 0 },
};
const PANDA: ConsultaAvaliacao = { ...C, id: "dois", numero: "TA-BBBB-2222", feitaEm: "2026-12-25T09:05:00.000Z", entrada: { ...C.entrada, marca: "Fiat", modelo: "panda" } };
const CANCELADA: ConsultaCancelada = { id: "um", numero: C.numero, nome: null, tipo: "avaliacao", operacao: "comprar", carros: [{ marca: "Renault", modelo: "clio", ano: 2018 }], feitaEm: C.feitaEm, canceladaEm: "2026-12-26T10:00:00.000Z" };
const NINGUEM: AcessosConsulta = { responsavel: null, conversas: [], links: [] };

const montar = (o: React.ReactNode) => { const cliente = new QueryClient(); cliente.setQueryData(["conta"], ANA); return { cliente, ...render(<QueryClientProvider client={cliente}>{o}</QueryClientProvider>) }; };
async function abrir(acao: string) {
  montar(<HistoricoConsultas />);
  fireEvent.click(await screen.findByRole("button", { name: "Ações para Renault Clio de 2018, TA-7K4M-92QX" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: acao }));
  return screen.findByRole("dialog");
}
const pagina = <T,>(itens: T[]) => ({ itens, total: itens.length, paginas: 1 });
const resumo = (total: number, canceladas: number) => ({ total, canceladas, carros: [], tipos: [{ tipo: "comprar" as const, total, boas: 0, medias: 0, mas: 0, "sem-avaliacao": total, partilhadas: 0, "por-partilhar": total, semana: total }] });
beforeEach(() => { jest.resetAllMocks(); reporConsultas(); api.obterConsultas.mockResolvedValue(pagina([C, PANDA])); api.obterCanceladas.mockResolvedValue(pagina([])); api.obterResumo.mockResolvedValue(resumo(2, 0)); api.obterAcessos.mockResolvedValue(NINGUEM); });

test("renomear: avisa quando o nome é longo de mais, mostra o erro da API e troca o nome na lista", async () => {
  const janela = await abrir("Renomear"), campo = within(janela).getByLabelText("Nome"), guardar = within(janela).getByRole("button", { name: "Guardar" });
  fireEvent.change(campo, { target: { value: "x".repeat(61) } }); fireEvent.click(guardar);
  expect(within(janela).getByText("Use até 60 caracteres.")).toBeTruthy(); expect(campo.getAttribute("aria-invalid")).toBe("true"); expect(api.renomearConsulta).not.toHaveBeenCalled();
  fireEvent.change(campo, { target: { value: "  Veículo do João " } }); expect(campo.getAttribute("aria-invalid")).toBe("false");
  api.renomearConsulta.mockRejectedValueOnce(new ErroHttp("NAO_ENCONTRADO", "Esta consulta já não existe.")); fireEvent.click(guardar); await within(janela).findByText("Esta consulta já não existe.");
  api.renomearConsulta.mockResolvedValue({ ...C, nome: "Veículo do João" }); api.obterConsultas.mockResolvedValue(pagina([{ ...C, nome: "Veículo do João" }, PANDA])); fireEvent.click(guardar);
  await screen.findByRole("heading", { name: "Veículo do João" }); expect(api.renomearConsulta).toHaveBeenLastCalledWith("um", "Veículo do João");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
test("quem pode ver: mostra pessoas, grupos e links, e só retira depois de confirmar", async () => {
  api.obterAcessos.mockResolvedValue({
    responsavel: "Auto Dono", links: [{ id: "l", titulo: "O preço deste veículo: Clio", criadaEm: C.feitaEm, expiraEm: "2027-03-26T09:05:00.000Z" }],
    conversas: [{ id: "d", tipo: "direta", nome: null, pessoas: ["Rui Costa"], comContas: false, enviadaEm: C.feitaEm }, { id: "g", tipo: "grupo", nome: "Vendas", pessoas: ["Rui Costa", "Dono"], comContas: true, enviadaEm: C.feitaEm }],
  });
  api.retirarAcesso.mockResolvedValue(null);
  const janela = await abrir("Quem pode ver"), rui = (await within(janela).findByText("Rui Costa")).closest("li")!, grupo = within(janela).getByText("Vendas").closest("li")!;
  expect(rui.textContent).toContain("Só o preço de mercado"); expect(grupo.textContent).toMatch(/Vê tudo.*Rui Costa e Dono/); expect(janela.textContent).toContain("O responsável e os gerentes da loja veem sempre");
  fireEvent.click(within(rui).getByRole("button", { name: "Remover o acesso: Rui Costa" })); expect(api.retirarAcesso).not.toHaveBeenCalled();
  fireEvent.click(within(rui).getByRole("button", { name: "Manter" })); fireEvent.click(within(rui).getByRole("button", { name: "Remover o acesso: Rui Costa" })); fireEvent.click(within(rui).getByRole("button", { name: "Remover acesso" }));
  await waitFor(() => expect(within(janela).queryByRole("button", { name: "Remover o acesso: Rui Costa" })).toBeNull()); expect(api.retirarAcesso).toHaveBeenCalledWith("um", "d");
  const link = within(janela).getByText("O preço deste veículo: Clio").closest("li")!; fireEvent.click(within(link).getByRole("button")); fireEvent.click(within(link).getByRole("button", { name: "Remover acesso" }));
  await waitFor(() => expect(links.revogarLink).toHaveBeenCalledWith("l"));
});
test("cancelar: diz quem deixa de ver, tira a linha, e o separador deixa reativar", async () => {
  api.obterAcessos.mockResolvedValue({ ...NINGUEM, responsavel: "Auto Dono", conversas: [{ id: "d", tipo: "direta", nome: null, pessoas: ["Rui Costa"], comContas: true, enviadaEm: C.feitaEm }] });
  api.cancelarConsulta.mockResolvedValue(null); api.reativarConsulta.mockResolvedValue(C);
  const janela = await abrir("Cancelar consulta"); await within(janela).findByText("Deixam também de a ver: Rui Costa e o responsável da loja.");
  api.obterCanceladas.mockResolvedValue(pagina([CANCELADA])); api.obterConsultas.mockResolvedValue(pagina([PANDA])); api.obterResumo.mockResolvedValue(resumo(1, 1)); fireEvent.click(within(janela).getByRole("button", { name: "Cancelar consulta" }));
  await waitFor(() => expect(screen.queryByRole("heading", { name: "Renault Clio de 2018" })).toBeNull()); expect(screen.getByText(/Consulta cancelada\. Pode reativá-la/)).toBeTruthy();
  fireEvent.click(await screen.findByRole("radio", { name: "Canceladas (1)" }));
  expect(await screen.findByRole("heading", { name: "Renault Clio de 2018" })).toBeTruthy(); expect(screen.queryByRole("link", { name: /Ver o resultado/ })).toBeNull(); expect(document.body.textContent).not.toMatch(/13\.200/);
  api.obterCanceladas.mockResolvedValue(pagina([])); api.obterConsultas.mockResolvedValue(pagina([C, PANDA])); api.obterResumo.mockResolvedValue(resumo(2, 0)); fireEvent.click(screen.getByRole("button", { name: /^Reativar/ })); await screen.findByText(/Não tem consultas canceladas/);
  fireEvent.click(screen.getByRole("radio", { name: "Ativas (2)" })); await waitFor(() => expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Renault Clio de 2018", "Fiat Panda de 2018"]));
});
test("os avisos dizem o motivo e o que se pode fazer", async () => {
  const base = { id: "um", referencia: null, repetir: jest.fn() }, { rerender, cliente } = montar(<ConsultaRecusada {...base} motivo="sem-acesso" />);
  const mostrar = (o: React.ReactNode) => rerender(<QueryClientProvider client={cliente}>{o}</QueryClientProvider>);
  expect(screen.getByRole("heading", { name: "Não tem acesso a esta consulta" })).toBeTruthy(); expect(screen.getByRole("link", { name: "Voltar" }).getAttribute("href")).toBe("/painel/consultas"); expect(useCabecalhoStore.getState().semMenu).toBe(true);
  mostrar(<ConsultaRecusada {...base} motivo="sem-sessao" />); expect(useCabecalhoStore.getState().semMenu).toBe(false); expect(screen.getByRole("link", { name: "Iniciar sessão" })).toBeTruthy();
  mostrar(<ConsultaRecusada {...base} motivo="avaria" />); fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" })); expect(base.repetir).toHaveBeenCalled();
  mostrar(<ConsultaRecusada {...base} motivo="indisponivel" />); expect(screen.getByRole("heading", { name: "Esta consulta está cancelada" })).toBeTruthy(); expect(screen.getByRole("link", { name: "Voltar ao painel" }).getAttribute("href")).toBe("/painel"); expect(screen.queryByRole("button", { name: /Reativar/ })).toBeNull();
  mostrar(<ConsultaRecusada {...base} motivo="cancelada" />); expect(screen.queryByRole("link", { name: "Voltar ao painel" })).toBeNull(); api.reativarConsulta.mockRejectedValueOnce(new Error("x"));
  fireEvent.click(screen.getByRole("button", { name: "Reativar consulta" })); await screen.findByText("Não foi possível reativar. Tente novamente."); expect(api.reativarConsulta.mock.calls[0][0]).toBe("um");
});
