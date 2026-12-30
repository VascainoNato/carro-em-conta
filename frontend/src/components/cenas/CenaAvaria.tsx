import { Carro } from "@/components/cenas/Carro";
import { Fumo } from "@/components/cenas/Fumo";
import { Patio } from "@/components/cenas/Patio";
import { Triangulo } from "@/components/cenas/Triangulo";

/** Quem não consegue entrar ficou parado à beira da estrada, com os quatro piscas ligados. */
export function CenaAvaria({ chamado = false }: { /** O pedido já seguiu: o capô fecha e o carro espera. */ chamado?: boolean }) {
  return (
    <Patio estado="avaria" className="registo">
      <p aria-hidden className="patio-titulo registo-titulo">{chamado ? "A ajuda vem a caminho" : "Vamos pôr o veículo a andar"}</p>
      <div aria-hidden className="patio-chao">
        <div className="avaria">
          <Triangulo className="avaria-triangulo" />
          <div className="avaria-carro">
            <Carro avariado={!chamado} />
            {!chamado && <Fumo className="right-[18%] bottom-[62%] size-12 lg:size-24" />}
          </div>
        </div>
      </div>
    </Patio>
  );
}
