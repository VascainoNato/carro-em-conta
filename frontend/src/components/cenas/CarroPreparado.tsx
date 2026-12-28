import { Sparkles, Tag } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Carro } from "@/components/cenas/Carro";
import { Laco } from "@/components/cenas/Laco";
import type { Preparacao } from "@/types/entrada.types";

const LAMA = [[24, 60, 11, 5], [92, 62, 17, 4], [128, 57, 9, 5], [152, 62, 10, 4], [218, 60, 9, 4], [40, 44, 7, 3], [200, 47, 8, 3], [70, 52, 6, 3]];
const ESPUMA = [[84, 9, 9], [98, 4, 11], [114, 5, 9], [128, 11, 8], [38, 37, 8], [28, 44, 6], [178, 40, 8], [192, 42, 10], [206, 46, 7], [90, 56, 7], [102, 60, 9], [118, 57, 7], [146, 60, 8], [17, 60, 7]];
/** Os fios de água: abrem do chuveiro para o tejadilho e para o capô. */
const AGUA = [[108, 66], [112, 88], [117, 108], [123, 132], [128, 152], [132, 174]];
const BRILHOS = [[62, 10, 9], [150, 6, 7], [214, 26, 9], [8, 28, 7], [112, 50, 6]];
const ESTRELA = "M0-1Q.12-.12 1 0 .12.12 0 1-.12.12-1 0-.12-.12 0-1z";


/** A mangueira com um chuveirinho, que desce do teto quando o carro já está parado. "teto" é a altura de onde sai, na medida do carro. */
function Mangueira({ teto }: { teto: number }) {
  // O Next mantém escondidas as páginas anteriores: um id fixo ficaria repetido.
  const corte = useId();
  return (
    <svg viewBox="0 0 240 90" className="preparar-camada">
      <ellipse className="mangueira-poca" cx="120" cy="89" rx="112" ry="3.5" fill="#9fd4ff" />
      <clipPath id={corte}><path d={`M-60 ${teto}h360V90H-60z`} /></clipPath>
      <g clipPath={`url(#${corte})`}>
        <g className="mangueira-desce">
          <g className="mangueira-baloica" style={{ transformOrigin: `120px ${teto}px` }}>
            <g className="mangueira-agua" stroke="#9fd4ff" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="6 7">{AGUA.map(([de, ate]) => <path key={de} d={`M${de}-27 ${ate} 24`} />)}</g>
            <path d={`M120 ${teto - 4}V-58c0 6 13 5 13 10s-13 4-13 9`} fill="none" stroke="#4fae6c" strokeWidth="5" strokeLinecap="round" />
            <path d="M117-42h6l2 6h-10z" fill="#8d9db5" /><path d="M112-37h16l6 8h-28z" fill="#dfe6f0" stroke="#8d9db5" strokeWidth="1.2" />
          </g>
        </g>
      </g>
      <rect className="mangueira-suporte" x="110" y={teto - 3} width="20" height="6" rx="2" fill="#8d9db5" />
    </svg>
  );
}

/** O carro a ser preparado para vender. Está sempre tudo montado: cada passo mostra a sua parte e apaga devagar a anterior (ver "preparar" em globals.css). */
export function CarroPreparado({ etapa, teto }: { etapa: Preparacao; teto: number }) {
  const [anterior, setAnterior] = useState(etapa);
  // Só na primeira etapa é que se espera pelo carro. Daí em diante, ele já lá está.
  const [mudou, setMudou] = useState(false);
  if (anterior !== etapa) { setAnterior(etapa); setMudou(true); }
  // O Next guarda a página de onde se sai: ao voltar, o carro chega outra vez.
  useEffect(() => () => setMudou(false), []);
  return (
    <div className="preparar" data-etapa={etapa} data-chegada={mudou ? undefined : ""}>
      {/* Só isto anda: a mangueira fica à espera no lugar dela. */}
      <div className="preparar-viatura">
        <Carro rodas="preparar-roda" />
        <svg viewBox="0 0 240 90" className="preparar-camada">
          <g className="preparar-lama" fill="#7a5530">{LAMA.map(([x, y, rx, ry]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={rx} ry={ry} />)}</g>
          <g fill="#fff" stroke="#b9dcf8" strokeWidth="1">{ESPUMA.map(([x, y, r], i) => <g key={`${x}-${y}`} className="espuma" style={{ "--n": i }}><circle className="preparar-espuma" cx={x} cy={y} r={r} /></g>)}</g>
        </svg>
      </div>
      <Mangueira teto={teto} />
      <svg viewBox="0 0 240 90" className="preparar-camada">
        <g className="parte parte-brilho" fill="#fff">{BRILHOS.map(([x, y, t], i) => <g key={x} transform={`translate(${x} ${y}) scale(${t})`}><path className="preparar-brilho" style={{ "--n": i }} d={ESTRELA} /></g>)}</g>
        <g className="parte parte-pano"><g className="preparar-pano"><path d="M-13-8q13-5 26 0l2 15q-15 6-30 0z" fill="#3f7be8" stroke="#1f56c4" strokeWidth="1.5" /><path d="M-7-3q7-2 14 0" stroke="#fff" strokeOpacity=".6" strokeWidth="1.5" fill="none" /></g></g>
        <g className="parte parte-foto">
          <path fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" d="M-14 2v-20h20M234-18h20V2M254 68v20h-20M6 88h-20V68" />
          <rect className="preparar-flash" x="-14" y="-18" width="268" height="106" rx="6" fill="#fff" />
        </g>
      </svg>
      <div className="parte parte-laco"><Laco className="patio-laco" /></div>
      <span className="parte parte-pano preparar-etiqueta bg-sol text-marinho"><Sparkles />A brilhar</span>
      <span className="parte parte-laco preparar-etiqueta bg-white text-marinho"><Tag />Vende-se</span>
    </div>
  );
}
