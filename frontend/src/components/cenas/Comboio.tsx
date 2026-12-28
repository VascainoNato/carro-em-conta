import { Carro } from "@/components/cenas/Carro";
import { Fumo } from "@/components/cenas/Fumo";
import { Placa } from "@/components/base/Placa";

const CABO = "mb-[1.6rem] h-1 flex-1 bg-marinho-texto md:mb-[2.4rem]";

/** O carro puxa o nome do site e, presa a ele, a página nova. Só aparece durante a mudança (ver "viagem" em globals.css). */
export function Comboio() {
  return (
    <div aria-hidden>
      <div className="viagem viagem-estrada"><div className="viagem-tracos" /></div>
      <div className="viagem viagem-comboio">
        <span className="viagem-engate" />
        <span className={CABO} />
        <span className="mb-2 text-[1.8rem] md:text-[2.6rem]"><Placa /></span>
        <span className={CABO} />
        <span className="viagem-carro relative w-52 shrink-0 md:w-80">
          <Fumo className="bottom-1 left-0 size-16 md:size-24" />
          <Carro rodas="viagem-roda" />
        </span>
      </div>
    </div>
  );
}
