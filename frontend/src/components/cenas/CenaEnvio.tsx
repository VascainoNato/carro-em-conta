import { Carro } from "@/components/cenas/Carro";
import { Placa } from "@/components/base/Placa";

/** O carro leva o resultado em cima do tejadilho. Enquanto o link se cria, anda; com ele pronto, chega à placa. */
export function CenaEnvio({ estado }: { estado: "a-preparar" | "pronto" | "erro" }) {
  return (
    <div aria-hidden data-estado={estado} className="envio overflow-hidden rounded-xl bg-marinho">
      <div className="relative h-24">
        <span className="envio-placa absolute right-4 bottom-0 flex flex-col items-center text-sm">
          <Placa texto="Link pronto" /><span className="h-5 w-1 bg-marinho-texto" />
        </span>
        <span className="envio-carro absolute bottom-[-0.3rem] left-4 block w-28">
          <svg viewBox="0 0 48 32" className="absolute -top-3 left-[34%] w-9">
            <rect x="1" y="1" width="46" height="30" rx="3" fill="#fff" stroke="#0f2747" strokeOpacity=".3" /><path d="M2 3l22 16L46 3" fill="none" stroke="#1a56c4" strokeWidth="3" />
          </svg>
          <Carro rodas="envio-roda" />
        </span>
      </div>
      <div className="flex h-5 items-center border-t-2 border-marinho-texto"><span className="envio-estrada quadro-estrada block h-0.5 w-full" /></div>
    </div>
  );
}
