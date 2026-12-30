import { PERIODOS } from "@/lib/periodos";
import type { Dias } from "@/types/ecra.types";

const LISTA = "lista h-11 min-w-0 rounded-lg border border-input bg-card pl-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-48";
interface Props<V extends Dias | ""> { valor: V; mudar: (v: V) => void; /** A que se refere o período. */ legenda: string; className?: string }

/** Os últimos dias que se quer ver. Quem começa sem período nenhum pode voltar a vê-los todos. */
export function EscolhaPeriodo<V extends Dias | "">({ valor, mudar, legenda, className = "", semPeriodo = true }: Props<V> & { /** Deixa escolher tudo. */ semPeriodo?: boolean }) {
  return (
    <select aria-label={legenda} value={valor} onChange={(e) => mudar(e.target.value as V)} className={`${LISTA} ${className}`}>
      {semPeriodo && <option value="">Desde sempre</option>}
      {PERIODOS.map((p) => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}
    </select>
  );
}
