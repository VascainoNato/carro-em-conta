import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { Semaforo } from "@/components/resultado/Semaforo";
import type { Tom } from "@/types/ecra.types";

export const ICONES = { bom: CircleCheck, atencao: CircleAlert, mau: CircleX } satisfies Record<Tom, unknown>;
const CORES: Record<Tom, string> = { bom: "bg-[#0a7d1c] text-white", atencao: "bg-sol text-marinho", mau: "bg-[#c22f30] text-white" };

/** A resposta em poucas palavras, com o semáforo. */
export function Veredicto({ tom, mensagem, compacto }: { tom: Tom; mensagem: string; /** Para listas: sem fundo e com a letra do texto. */ compacto?: boolean }) {
  return (
    <p className={`flex w-fit items-center font-semibold ${compacto ? "gap-2" : `gap-3 rounded-lg px-4 py-2.5 text-xl ${CORES[tom]}`}`}>
      <Semaforo tom={tom} className={compacto ? "h-4" : "h-6"} />
      {mensagem}
    </p>
  );
}
