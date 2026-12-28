import { create } from "zustand";
import type { Consulta, JanelaConsulta, SeparadorConsultas } from "@/types/consulta.types";
import type { Dias } from "@/types/ecra.types";
import type { Operacao } from "@/types/simulacao.types";

/** O que se escolheu ao ver as consultas. Os dados ficam no React Query. */
interface EstadoPainel {
  separador: SeparadorConsultas;
  /** A janela aberta sobre uma consulta. "lista" é onde se abriu: o Next guarda as páginas anteriores, e só uma a mostra. */ gerir: { janela: JanelaConsulta; consulta: Consulta; lista: string } | null;
  /** A linha que está a sair do ecrã. */ aSair: string | null; /** O que acabou de se fazer. */ aviso: string | null;
  /** Para onde levam os carros sugeridos a quem ainda não consultou nenhum. */ operacao: Operacao;
  /** O painel dos filtros avançados. */ filtrosAbertos: boolean;
  /** De quem se veem as consultas da loja. Vazio: de todos. */ consultasDe: string;
  /** Na página dos colaboradores. */ separadorEquipa: "equipa" | "desempenho";
  /** Em "Editar conta". */ separadorConta: "dados" | "preferencias";
  /** Vazio: de todos. */ desempenhoDe: string; desempenhoDias: Dias;
}
const CONSULTAS = { separador: "ativas" as const, gerir: null, aSair: null, aviso: null, operacao: "comprar" as const, filtrosAbertos: false };
export const usePainelStore = create<EstadoPainel>()(() => ({ ...CONSULTAS, consultasDe: "", separadorEquipa: "equipa", separadorConta: "dados", desempenhoDe: "", desempenhoDias: "30" }));

export const verSeparador = (separador: SeparadorConsultas) => usePainelStore.setState({ separador, aviso: null });
export const gerirConsulta = (gerir: EstadoPainel["gerir"]) => usePainelStore.setState(gerir ? { gerir, aviso: null } : { gerir });
export const tirarLinha = (aSair: string | null) => usePainelStore.setState({ aSair });
export const avisarConsultas = (aviso: string | null) => usePainelStore.setState({ aviso });
export const verFiltros = (filtrosAbertos: boolean) => usePainelStore.setState({ filtrosAbertos });
export const reporConsultas = () => usePainelStore.setState(CONSULTAS);
export const verConsultasDe = (consultasDe: string) => usePainelStore.setState({ consultasDe });
export const escolherOperacao = (operacao: Operacao) => usePainelStore.setState({ operacao });
export const verSeparadorEquipa = (separadorEquipa: EstadoPainel["separadorEquipa"]) => usePainelStore.setState({ separadorEquipa });
export const verSeparadorConta = (separadorConta: EstadoPainel["separadorConta"]) => usePainelStore.setState({ separadorConta });
export const filtrarDesempenho = ({ pessoa, dias }: { pessoa?: string; dias?: Dias }) => usePainelStore.setState((s) => ({ desempenhoDe: pessoa ?? s.desempenhoDe, desempenhoDias: dias ?? s.desempenhoDias }));
