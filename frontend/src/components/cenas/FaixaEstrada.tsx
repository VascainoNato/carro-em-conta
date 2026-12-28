import type { CSSProperties } from "react";
import { VeiculoTraco, type Veiculo } from "@/components/cenas/VeiculoTraco";

interface Props {
  veiculos: Veiculo[]; /** Os segundos que cada um demora a atravessar. É da estrada, e não do veículo: com ritmos diferentes, um apanhava o outro. */ tempo: number;
  /** Onde vai o primeiro ao abrir a página, de 0 a 1. Os outros seguem à mesma distância uns dos outros. */ inicio?: number;
  tras?: boolean; className?: string;
}

/** Uma estrada a toda a largura do painel, por trás do que lá estiver, com veículos a passar devagar (ver "faixa" em globals.css). No telemóvel só passa o primeiro. */
export function FaixaEstrada({ veiculos, tempo, inicio = 0, tras, className = "" }: Props) {
  return (
    <div aria-hidden className={`faixa ${className}`} data-sentido={tras ? "tras" : undefined} style={{ "--tempo-faixa": `${tempo}s` } as CSSProperties}>
      {veiculos.map((v, i) => <div key={v} className="faixa-veiculo" style={{ "--onde": (inicio + i / veiculos.length) % 1 } as CSSProperties}><VeiculoTraco tipo={v} /></div>)}
    </div>
  );
}
