import type { CSSProperties, ReactNode } from "react";
import type { VistaMostrador } from "@/types/ecra.types";

/** O ponto no mostrador: 0 graus é em cima, negativo para a esquerda. */
const ponto = (graus: number, raio: number) => { const a = (graus * Math.PI) / 180; return `${(160 + raio * Math.sin(a)).toFixed(1)} ${(160 - raio * Math.cos(a)).toFixed(1)}`; };
const TRACOS = Array.from({ length: 31 }, (_, i) => -90 + i * 6);
/** Nenhuma é verde nem vermelha: um terço não é melhor do que outro. */
const CORES = ["#c6d3e6", "#3f7be8", "var(--sol)"];

/** O mostrador do tablier: três zonas, traços e o ponteiro vermelho. Só desenho: o valor lê-se sempre em texto. As animações estão em globals.css ("ponteiro"). */
export function Mostrador({ graus, acesas, marcas = [], fundo, children, className = "w-full" }: VistaMostrador & { /** No máximo, o ponteiro treme. */ fundo?: boolean; /** O visor, por baixo do eixo. */ children?: ReactNode; className?: string }) {
  const base = children ? 238 : 182;
  return (
    <svg aria-hidden viewBox={`0 0 320 ${base + 6}`} className={`velocimetro block ${className}`} data-fundo={fundo || undefined}>
      <path d={`M8 160a152 152 0 0 1 304 0v${base - 180}a20 20 0 0 1-20 20H28a20 20 0 0 1-20-20z`} fill="#0a1c38" stroke="#5b6d88" strokeWidth="3" />
      {CORES.map((cor, i) => <path key={cor} className="velocimetro-zona" data-aceso={i < acesas || undefined} d={`M${ponto(-88.5 + i * 60, 134)}A134 134 0 0 1 ${ponto(-31.5 + i * 60, 134)}`} fill="none" stroke={cor} strokeWidth="13" />)}
      {TRACOS.map((g, i) => <path key={g} d={`M${ponto(g, 124)}L${ponto(g, i % 5 ? 118 : 112)}`} stroke="#fff" strokeOpacity={i % 5 ? 0.45 : 0.9} strokeWidth={i % 5 ? 1.5 : 2.5} />)}
      {marcas.map((m) => <text key={m.texto} x={ponto(m.graus, 82).split(" ")[0]} y={ponto(m.graus, 82).split(" ")[1]} dominantBaseline="central" textAnchor="middle" fill="#fff" className="font-heading text-[27px] font-semibold">{m.texto}</text>)}
      <g className="ponteiro-varre"><g className="ponteiro" style={{ "--graus": `${graus}deg` } as CSSProperties}><path className="ponteiro-treme fill-mau" d="M155 164 158.5 46h3L165 164z" /></g></g>
      <circle cx="160" cy="160" r="13" fill="#e3e9f2" /><circle cx="160" cy="160" r="6" className="fill-marinho" />
      {children}
    </svg>
  );
}
