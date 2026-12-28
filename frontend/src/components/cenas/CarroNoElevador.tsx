import { Wrench } from "lucide-react";
import { Carro } from "@/components/cenas/Carro";

/** A chave de bocas, com a boca na origem: roda à volta da porca. */
const CHAVE = "M-7-6A9 9 0 1 0 7-6L4 1h-8zM-3.6 7h7.2l1 32a4.6 4.6 0 0 1-9.2 0z";

/** O carro na oficina: entra, sobe no elevador e só depois chegam as ferramentas (ver "oficina" em globals.css). */
export function CarroNoElevador() {
  return (
    <div className="preparar oficina">
      <svg viewBox="0 0 240 90" className="preparar-camada">
        <g className="oficina-ferramenta">
          {/* A caixa de ferramentas, no chão por baixo da roda da frente. */}
          <path d="M187 73v-5q0-3 3-3h16q3 0 3 3v5" fill="none" stroke="#c6d3e6" strokeWidth="3" />
          <rect x="174" y="72" width="48" height="18" rx="2.5" fill="#1f56c4" /><path d="M174 79h48" stroke="#0f2747" strokeOpacity=".5" strokeWidth="1.5" /><rect x="194" y="76" width="8" height="6" rx="1" className="fill-sol" />
        </g>
        {/* A tesoura do elevador estica-se a partir da base. */}
        <g className="oficina-tesoura" stroke="#c6d3e6" strokeWidth="4.5" strokeLinecap="round"><path d="M88 85 152 40M152 85 88 40" stroke="#0f2747" strokeWidth="8" /><path d="M88 85 152 40" /><path d="M152 85 88 40" /><circle cx="120" cy="62.5" r="3" fill="#0f2747" stroke="none" /></g>
        <rect x="74" y="85" width="92" height="5" rx="2" fill="#5b6d88" />
      </svg>
      {/* A chegada mexe na viatura; a subida mexe só no que está dentro dela. */}
      <div className="preparar-viatura">
        <div className="oficina-sobe">
          <Carro rodas="preparar-roda" />
          <svg viewBox="0 0 240 90" className="preparar-camada">
            <rect className="oficina-apoio" x="78" y="74" width="84" height="5" rx="2" fill="#dfe6f0" stroke="#5b6d88" />
            <g className="oficina-ferramenta">
              <g transform="translate(55 70)"><path className="oficina-chave" d={CHAVE} fill="#eef3fa" stroke="#42536e" strokeWidth="1.6" strokeLinejoin="round" /></g>
              {/* A chave de fendas, a afinar o para-choques. */}
              <g transform="translate(231 64) rotate(38)"><g className="oficina-fendas"><path d="M0-1.4h16v2.8H0z" fill="#eef3fa" stroke="#42536e" strokeWidth=".8" /><rect x="15" y="-4.5" width="19" height="9" rx="3.5" className="fill-mau" /><path d="M19-1.5h11M19 1.5h11" stroke="#fff" strokeOpacity=".5" /></g></g>
              <g className="oficina-faiscas fill-sol"><circle cx="39" cy="58" r="2" /><circle cx="71" cy="55" r="1.6" /><circle cx="33" cy="71" r="1.5" /></g>
            </g>
          </svg>
        </div>
      </div>
      <span className="oficina-ferramenta preparar-etiqueta oficina-etiqueta bg-sol text-marinho"><Wrench />Em ajustes</span>
    </div>
  );
}
