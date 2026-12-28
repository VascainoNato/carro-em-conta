import type { ReactNode } from "react";
import { Carro } from "@/components/cenas/Carro";
import { Casa } from "@/components/cenas/Casa";
import { Loja } from "@/components/cenas/Loja";
import { Patio } from "@/components/cenas/Patio";
import type { Perfil } from "@/types/simulacao.types";

/** O carro chega à casa, ou ao stand, de quem acabou de entrar. É a mesma cena de criar conta, agora com a conta feita (ver "painel" em globals.css). */
export function CenaPainel({ perfil, placa, acoes }: { perfil: Perfil; placa: string; acoes: ReactNode }) {
  const particular = perfil === "particular";
  return (
    <Patio estado="painel" className="registo painel">
      <div className="painel-texto contentor">
        <h1 className="patio-titulo text-3xl font-bold tracking-tight wrap-anywhere md:text-5xl">Olá, {placa}</h1>
        <p className="patio-titulo mt-2 text-lg md:text-xl">O que quer fazer hoje?</p>
        <div className="patio-titulo mt-5 flex flex-wrap gap-3">{acoes}</div>
      </div>
      <div aria-hidden className="patio-chao contentor">
        <div className="painel-lote">
          {particular ? <Casa nome={placa} /> : <Loja nome={placa} />}
          <div className={`registo-carro painel-carro ${particular ? "na-garagem" : "na-loja"}`}><Carro rodas="painel-roda" /></div>
        </div>
      </div>
    </Patio>
  );
}
