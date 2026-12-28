import { LUZES } from "@/lib/tons";
import type { Tom } from "@/types/ecra.types";

const ACESA: Record<Tom, string> = { bom: "fill-bom", atencao: "fill-sol", mau: "fill-mau" };

/** Um semáforo deitado com uma luz acesa. O lugar da luz diz o mesmo a quem não distingue as cores, e o texto ao lado também. */
export function Semaforo({ tom, className = "h-5" }: { tom: Tom; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 52 20" className={`w-auto shrink-0 ${className}`}>
      <rect x=".5" y=".5" width="51" height="19" rx="6" fill="#14171c" stroke="#3d434d" />
      {LUZES.map((l, i) => <circle key={l} cx={10 + 16 * i} cy="10" r={l === tom ? 6.5 : 5.5} className={ACESA[l]} opacity={l === tom ? 1 : 0.22} />)}
    </svg>
  );
}

/** Só a luz, para as listas em que cada linha tem a sua. */
export const Luz = ({ tom }: { tom: Tom }) => <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0"><circle cx="8" cy="8" r="7" className={ACESA[tom]} stroke="#14171c" strokeOpacity=".25" /></svg>;
