import type { SVGProps } from "react";

const RAIOS = [0, 72, 144, 216, 288];

/** Um pneu com jante. "className" vai para a parte que roda. */
export function Roda({ className, ...svg }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden {...svg}>
      <g className={`origin-center ${className ?? ""}`}>
        <circle cx="50" cy="50" r="48" fill="#0a1322" stroke="#5b6d88" strokeWidth="2" />
        <circle cx="50" cy="50" r="42" fill="none" stroke="#33445f" strokeWidth="5" strokeDasharray="5 6" />
        <circle cx="50" cy="50" r="31" fill="#1b2b45" stroke="#dfe6f0" strokeWidth="4" />
        {RAIOS.map((g) => <path key={g} d="M46 47 43 21h14l-3 26z" fill="#dfe6f0" transform={`rotate(${g} 50 50)`} />)}
        <circle cx="50" cy="50" r="8" className="fill-sol" />
      </g>
    </svg>
  );
}
