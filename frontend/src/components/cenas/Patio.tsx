import type { ReactNode } from "react";
import { Cidade } from "@/components/cenas/Cidade";
import { usePeriodo } from "@/hooks/usePeriodo";

/** Só se veem de dia e ao nascer ou pôr do sol. */
const NUVENS = ["top-3 left-[38%] w-16 lg:w-24", "top-8 left-[60%] w-12 lg:w-16", "top-[46%] left-[6%] w-24 max-lg:hidden", "top-[42%] right-[8%] w-32 max-lg:hidden"];

interface Props { estado: string; className?: string; children: ReactNode }

/** O fundo das cenas da conta: o céu à hora de quem visita, a cidade e a estrada (ver "patio" em globals.css). */
export function Patio({ estado, className = "", children }: Props) {
  return (
    <div className={`patio text-white ${className}`} data-estado={estado} data-periodo={usePeriodo()}>
      {NUVENS.map((n) => <svg key={n} aria-hidden viewBox="0 0 120 44" className={`patio-nuvem ${n}`}><path d="M18 44a16 16 0 0 1 1-32 26 26 0 0 1 48-2 20 20 0 0 1 32 10 12 12 0 0 1 3 24z" /></svg>)}
      <Cidade className="patio-cidade" />
      {children}
      <div aria-hidden className="patio-estrada"><div className="quadro-estrada h-1" /></div>
    </div>
  );
}
