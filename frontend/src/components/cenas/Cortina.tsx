import { useEffect, type ReactNode } from "react";
import { Carro } from "@/components/cenas/Carro";
import { Fumo } from "@/components/cenas/Fumo";
import { Placa } from "@/components/base/Placa";

interface Props { /** "abertura" ao chegar ao site, "partida" ao entrar na conta. */ className: string; /** O que diz a matrícula. Sem isto, o nome do site. */ texto?: string; /** O que o carro leva em cima. */ enfeite?: ReactNode; fechar: () => void }

/** O ecrã todo: um carro traz a placa, larga-a e arranca; depois o ecrã abre. Um toque ou uma tecla passa à frente (ver "abertura" em globals.css). */
export function Cortina({ className, texto, enfeite, fechar }: Props) {
  useEffect(() => {
    window.addEventListener("keydown", fechar, { once: true });
    return () => window.removeEventListener("keydown", fechar);
  }, [fechar]);
  const letra = "text-[2.25rem] md:text-[3.5rem]";
  return (
    <div aria-hidden className={`${className} fixed inset-0 z-50 overflow-hidden`} onClick={fechar}
      onAnimationEnd={(e) => { if (e.animationName === "abrir-baixo") fechar(); }}>
      <div className="abertura-cima absolute inset-x-0 top-0 h-[58%] bg-marinho">
        <div className={`abertura-placa absolute bottom-0 left-1/2 ${letra}`}>
          <Placa texto={texto} />
          <Fumo className="abertura-fumo bottom-0 left-[125%] size-28 md:size-40" />
        </div>
        {/* A caixa do carro tem a largura da placa: assim a distância é a mesma com qualquer nome. */}
        <div className={`abertura-carro absolute bottom-0 left-1/2 ${letra}`}>
          <span className="invisible"><Placa texto={texto} /></span>
          <div className="abertura-viatura absolute bottom-0 left-[calc(100%+1rem)] w-56 md:w-80">
            {/* O cabo que puxa a placa. */}
            <span className="abertura-cabo absolute right-[95%] bottom-[28%] h-1 w-[calc(18px+5%)] bg-marinho-texto" />
            {enfeite}
            <Carro rodas="abertura-roda" />
          </div>
        </div>
      </div>
      <div className="abertura-baixo absolute inset-x-0 bottom-0 h-[42%] border-t-4 border-marinho-texto bg-marinho">
        <div className="abertura-estrada absolute inset-x-0 top-8 h-1.5 md:top-12" />
      </div>
    </div>
  );
}
