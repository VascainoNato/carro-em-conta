import type { CSSProperties } from "react";
import { Placa } from "@/components/base/Placa";
import { Carro } from "@/components/cenas/Carro";
import { Patio } from "@/components/cenas/Patio";

/** A garagem com o carro do site, para dentro de uma janela. "avanco" vai de 0, à entrada, a 1, já dentro (ver "patio-baixo" em globals.css). */
export function CenaGaragem({ placa, avanco = 1, fechada, className = "" }: { placa: string; avanco?: number; /** O portão desce à frente do carro. */ fechada?: boolean; className?: string }) {
  return (
    <Patio estado="garagem" className={`patio-baixo ${className}`}>
      <div aria-hidden className="patio-chao" data-fechada={fechada || undefined} style={{ "--avanco": avanco } as CSSProperties}>
        <div className="patio-casa">
          <span className="patio-telhado" />
          <span className="flex h-[27%] items-center justify-center text-[0.8rem]"><Placa texto={placa} /></span>
          <div className="patio-vao"><span className="patio-luz" /><span className="patio-portao" /></div>
        </div>
        <div className="patio-carro"><Carro rodas="patio-roda" /></div>
        <div className="patio-casa patio-frente"><div className="patio-vao"><span className="patio-portao" /></div></div>
      </div>
    </Patio>
  );
}
