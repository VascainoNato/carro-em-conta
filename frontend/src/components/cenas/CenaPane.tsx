import { Carro } from "@/components/cenas/Carro";
import { Fumo } from "@/components/cenas/Fumo";
import { Patio } from "@/components/cenas/Patio";
import { Triangulo } from "@/components/cenas/Triangulo";

/** O carro vem a andar, perde força e pára sozinho. Só depois abre o capô e deita fumo (ver "pane" em globals.css). */
export function CenaPane() {
  return (
    <Patio estado="pane" className="registo h-full">
      <div aria-hidden className="patio-chao mt-auto">
        <div className="pane">
          <Triangulo className="pane-triangulo" />
          <div className="pane-carro">
            <Carro avariado rodas="pane-roda" />
            <Fumo aSubir className="pane-fumo bottom-[42%] left-[76%] aspect-square w-[20%]" />
          </div>
        </div>
      </div>
    </Patio>
  );
}
