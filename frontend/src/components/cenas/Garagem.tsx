import { Carro } from "@/components/cenas/Carro";
import { Placa } from "@/components/base/Placa";

/** Uma garagem com o carro do site e o nome numa matrícula na parede. O portão sobe quando se chega a ela (ver "garagem" em globals.css). */
export function Garagem({ nome }: { nome: string }) {
  return (
    <span className="relative flex flex-col items-center gap-3 overflow-hidden rounded-t-xl bg-marinho px-4 pt-8 pb-2.5">
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-6 border-t border-white/10 bg-[#1b3558]" />
      <span className="font-heading text-xl"><Placa texto={nome} /></span>
      <span className="garagem-carro relative block w-52"><Carro /></span>
      <span aria-hidden className="portao absolute inset-0" />
    </span>
  );
}
