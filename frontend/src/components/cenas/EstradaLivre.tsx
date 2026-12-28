import { Carro } from "@/components/cenas/Carro";
import { Patio } from "@/components/cenas/Patio";

/** O carro segue viagem, com o céu e a cidade das outras cenas (ver "estrada-livre" em globals.css). */
export const EstradaLivre = () => (
  <div aria-hidden>
    <Patio estado="livre" className="estrada-livre"><div className="patio-chao"><div className="livre-carro"><Carro rodas="livre-roda" /></div></div></Patio>
  </div>
);
