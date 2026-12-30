import { Carro } from "@/components/cenas/Carro";
import { Placa } from "@/components/base/Placa";

/** O lado de um cartão: o carro na estrada, com a marca na matrícula. No telemóvel fica por cima. */
export function FaixaCarro({ marca }: { marca: string }) {
  return (
    <div aria-hidden className="relative flex h-18 items-center justify-between overflow-hidden bg-marinho px-4 sm:h-full sm:min-h-28 sm:flex-col sm:px-0 sm:py-3">
      <span className="absolute inset-x-0 bottom-0 h-7 border-t border-white/60 bg-[#1b3558]"><span className="quadro-estrada absolute inset-x-0 bottom-1.5 block h-0.5" /></span>
      <span className="relative text-sm"><Placa texto={marca} /></span>
      <span className="relative block w-24 max-sm:mb-2.5 max-sm:self-end sm:w-28"><Carro /></span>
    </div>
  );
}
