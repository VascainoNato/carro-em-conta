import type { ReactNode } from "react";
import type { Sinal } from "@/types/notificacao.types";

/** A forma de cada sinal, como na estrada. A cor nunca é a única diferença. */
const FORMAS: Record<Sinal, { forma: ReactNode; dentro: string }> = {
  obrigacao: { forma: <circle cx="20" cy="20" r="17.5" fill="#1a56c4" stroke="#fff" strokeWidth="2" />, dentro: "text-white" },
  livre: { forma: <rect x="2.5" y="6.5" width="35" height="27" rx="5" fill="#0a7f1d" stroke="#fff" strokeWidth="2" />, dentro: "text-white" },
  perigo: { forma: <path d="M20 5 36 33.5H4z" className="fill-sol" stroke="#0f2747" strokeWidth="3.5" strokeLinejoin="round" />, dentro: "text-marinho translate-y-1 scale-80" },
  proibicao: { forma: <circle cx="20" cy="20" r="16" fill="#fff" className="stroke-mau" strokeWidth="5" />, dentro: "text-destructive" },
  informacao: { forma: <rect x="3" y="3" width="34" height="34" rx="6" fill="#1a56c4" stroke="#fff" strokeWidth="2" />, dentro: "text-white" },
};
/** Um sinal de trânsito com um ícone dentro. Vai sempre ao lado de um texto que diz o mesmo. */
export function SinalAviso({ sinal, children }: { sinal: Sinal; children: ReactNode }) {
  const { forma, dentro } = FORMAS[sinal];
  return (
    <span aria-hidden data-sinal={sinal} className="relative flex size-11 shrink-0 items-center justify-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 size-full drop-shadow-sm">{forma}</svg>
      <span className={`relative flex [&_svg]:size-5 [&_svg]:stroke-[2.25] ${dentro}`}>{children}</span>
    </span>
  );
}

/** O sino numa placa igual à do nome de quem tem sessão, que está ao lado. Com algo por ler, fica amarela. */
export function PlacaSino({ aceso, children }: { aceso: boolean; children: ReactNode }) {
  return (
    <span aria-hidden className={`flex rounded-lg p-[3px] shadow-sm transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md group-active:translate-y-0 group-data-popup-open:translate-y-0 motion-reduce:transform-none ${aceso ? "bg-sol text-marinho" : "bg-primary text-primary-foreground group-hover:shadow-primary/35"}`}>
      <span className={`flex h-8 w-9 items-center justify-center rounded-[0.4rem] border-2 [&_svg]:size-4.5 [&_svg]:stroke-[2.5] ${aceso ? "border-marinho" : "border-white"}`}>{children}</span>
    </span>
  );
}
