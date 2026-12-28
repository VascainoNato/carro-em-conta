import { useId } from "react";
import { Placa } from "@/components/base/Placa";

/** A casa de quem vende o seu carro: um só lugar na garagem, com o nome na matrícula por cima. */
export function Casa({ nome }: { nome: string }) {
  // O Next mantém escondidas as páginas anteriores: um id fixo ficaria repetido.
  const luz = useId();
  return (
    <div className="edificio">
      <svg viewBox="0 0 640 330">
        <defs><linearGradient id={luz} x1="0" x2="0" y1="0" y2="1"><stop stopColor="#ffd766" stopOpacity=".75" /><stop offset=".55" stopColor="#2c4a78" /><stop offset="1" stopColor="#14284a" /></linearGradient></defs>
        {/* A árvore. */}
        <path d="M34 330v-70" stroke="#6b4a2b" strokeWidth="10" />
        <g className="edificio-folha"><circle cx="34" cy="226" r="34" /><circle cx="12" cy="250" r="22" /><circle cx="58" cy="250" r="24" /></g>
        {/* A casa, de paredes caiadas e telha. */}
        <path d="M212 66V26h26v62z" className="edificio-cal" /><path d="M206 20h38v10h-38z" className="edificio-telha" />
        <path d="M74 140h216v190H74z" className="edificio-cal" />
        <path d="M54 146 182 44l128 102-10 10H64z" className="edificio-telha" />
        <path d="M74 310h216v20H74z" fill="#1f56c4" />
        <circle cx="182" cy="112" r="13" className="edificio-luz" stroke="#fff" strokeWidth="4" />
        <path d="M96 180h58v58H96z" className="edificio-luz" stroke="#fff" strokeWidth="5" /><path d="M125 180v58M96 209h58" stroke="#fff" strokeWidth="4" />
        <path d="M84 176h12v66H84zM154 176h12v66h-12z" fill="#1f56c4" />
        <path d="M92 244h66v9H92z" fill="#8d9db5" /><g className="edificio-folha"><circle cx="102" cy="240" r="8" /><circle cx="118" cy="238" r="9" /><circle cx="134" cy="239" r="8" /><circle cx="149" cy="240" r="8" /></g>
        <path d="M200 330V224q0-22 26-22t26 22v106z" fill="#1f56c4" stroke="#fff" strokeWidth="5" /><circle cx="243" cy="272" r="3.5" className="fill-sol" />
        {/* A garagem. */}
        <path d="M290 112h336v218H290z" className="edificio-parede" />
        <path d="M280 102h356v14H280z" fill="#b9c6d8" />
        <path d="M322 178h272v152H322z" fill="#0a1322" />
        <path d="M322 178h272v152H322z" fill={`url(#${luz})`} />
        <path d="M322 178h272v12H322z" fill="#b9c6d8" /><path d="M322 184h272" stroke="#8d9db5" strokeWidth="2" />
      </svg>
      <span className="casa-placa"><Placa texto={nome} /></span>
    </div>
  );
}
