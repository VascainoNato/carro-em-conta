import { useId } from "react";
import { Carro } from "@/components/cenas/Carro";

const RISCAS = Array.from({ length: 14 }, (_, i) => i);
const BANDEIRAS = Array.from({ length: 7 }, (_, i) => i);

/** O stand de quem compra para revender: letreiro com o nome, toldo, uma montra de cada lado e, ao meio, o portão aberto onde se prepara o carro. */
export function Loja({ nome }: { nome: string }) {
  // O Next mantém escondidas as páginas anteriores: um id fixo ficaria repetido.
  const luz = useId();
  return (
    <div className="edificio">
      <svg viewBox="0 0 640 330">
        <defs><linearGradient id={luz} x1="0" x2="0" y1="0" y2="1"><stop stopColor="#ffe9a3" stopOpacity=".95" /><stop offset=".45" stopColor="#7f97b8" /><stop offset="1" stopColor="#3d5a86" /></linearGradient></defs>
        {/* As bandeirolas dos stands, do letreiro até aos cantos. */}
        {[0, 1].map((lado) => (
          <g key={lado} transform={lado ? "translate(640 0) scale(-1 1)" : undefined}>
            <path d="M14 78V6M14 10Q70 46 130 24" fill="none" stroke="#c6d3e6" strokeWidth="3" />
            {BANDEIRAS.map((i) => { const x = 22 + i * 15, t = (x - 14) / 116, y = 10 * (1 - t) ** 2 + 92 * t * (1 - t) + 24 * t * t; return <path key={i} d={`M${x} ${y}h11l-5.5 13z`} className={["fill-sol", "fill-mau", "fill-white"][i % 3]} />; })}
          </g>
        ))}
        <path d="M180 78V56M460 78V56" stroke="#8d9db5" strokeWidth="8" />
        <rect x="126" y="6" width="388" height="58" rx="9" className="fill-sol" stroke="#fff" strokeWidth="4" />
        <text x="320" y="47" textAnchor="middle" className="fill-marinho font-heading text-[34px] font-bold tracking-tight">{nome}</text>
        <path d="M12 78h616v252H12z" className="edificio-parede" />
        <path d="M2 72h636v14H2z" fill="#b9c6d8" />
        {/* As montras. */}
        {[0, 1].map((lado) => (
          <g key={lado} transform={lado ? "translate(436 0)" : undefined}>
            <path d="M24 118h156v212H24z" fill="#0a1322" />
            <path d="M30 118h144v198H30z" fill={`url(#${luz})`} />
            <path d="M30 296h144v20H30z" fill="#c6d3e6" /><path d="M30 296h144" stroke="#fff" strokeWidth="2" />
            <path d="M40 296 116 140h22L62 296z" fill="#fff" opacity=".13" />
          </g>
        ))}
        {/* O portão aberto: a parede de azulejo ao fundo, o chão de lavagem e o portão enrolado em cima. */}
        <path d="M188 118h264v212H188z" fill="#6f8bb3" />
        <path d="M188 166h264M188 192h264M188 218h264M188 244h264M188 270h264M232 140v156M276 140v156M320 140v156M364 140v156M408 140v156" stroke="#fff" strokeOpacity=".16" strokeWidth="1.5" />
        <path d="M250 140h140l62 156H188z" fill="#ffe9a3" opacity=".22" />
        <path d="M188 296h264v34H188z" fill="#8d9db5" /><path d="M188 296h264" stroke="#0f2747" strokeOpacity=".3" strokeWidth="2" />
        <path d="M188 118h264v24H188z" fill="#c6d3e6" /><path d="M188 134h264M188 142h264" stroke="#0f2747" strokeOpacity=".35" strokeWidth="2" />
        <path d="M188 118v212M452 118v212" stroke="#0f2747" strokeWidth="8" />
        {/* O toldo. */}
        {RISCAS.map((i) => <path key={i} d={`M${12 + i * 44} 86h44v28a22 15 0 0 1-44 0z`} className={i % 2 ? "fill-white" : "fill-sol"} stroke="#0f2747" strokeOpacity=".15" />)}
      </svg>
      {/* O amarelo é só o de quem se regista. */}
      <span className="loja-carro left-[5.4%]"><Carro className="text-[#3f7be8]" /></span>
      <span className="loja-carro right-[5.4%]"><Carro className="text-[#e3e9f2]" /></span>
    </div>
  );
}
