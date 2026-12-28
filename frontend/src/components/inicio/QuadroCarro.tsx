import type { ReactNode } from "react";
import { Carro } from "@/components/cenas/Carro";
import { Fumo } from "@/components/cenas/Fumo";
import { Placa } from "@/components/base/Placa";
import { Triangulo } from "@/components/cenas/Triangulo";

interface Props { placa: string; /** Avariado: para com o capô aberto, os quatro piscas ligados e o triângulo no chão. Senão, segue viagem. */ avariado?: boolean; children: ReactNode }

/** O carro do site chega da direita a puxar uma matrícula, como na abertura, e o conteúdo aparece por baixo (ver "quadro" em globals.css). */
export function QuadroCarro({ placa, avariado, children }: Props) {
  return (
    <div className={`entra quadro flex flex-col overflow-hidden rounded-xl border bg-card ${avariado ? "avariado" : "a-andar"}`}>
      <div aria-hidden className="relative overflow-hidden bg-marinho px-3 pt-9 sm:px-6 md:pt-11">
        <div className="quadro-comboio flex items-end">
          <div className="quadro-carro relative w-[42%] max-w-56">
            {avariado && <Fumo className="bottom-[62%] left-[14%] size-8 sm:size-12" />}
            <div className="-scale-x-100"><Carro className={avariado ? "text-mau" : "text-bom"} rodas="quadro-roda" avariado={avariado} /></div>
          </div>
          <span className="relative -ml-1 h-9 w-7 shrink-0 sm:w-14">
            <span className="quadro-cabo absolute inset-x-0 bottom-4 h-0.5 bg-marinho-texto sm:bottom-5" />
            {avariado && <Triangulo className="quadro-triangulo absolute bottom-0 left-1/2 w-[86%] max-w-10 -translate-x-1/2" />}
          </span>
          <span className="mb-0.5 text-[0.9rem] sm:text-2xl"><Placa texto={placa} /></span>
        </div>
        <div className="-mx-6 h-6 border-t-2 border-marinho-texto pt-2.5"><div className="quadro-estrada h-0.5" /></div>
      </div>
      <div className="flex-1 p-5 md:p-7">{children}</div>
    </div>
  );
}
