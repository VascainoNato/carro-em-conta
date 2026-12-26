import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import type { Tom } from "@/types/ecra.types";

export const ICONES = { bom: CircleCheck, atencao: CircleAlert, mau: CircleX } satisfies Record<Tom, unknown>;
const CORES: Record<Tom, string> = { bom: "border-bom [&_svg]:text-bom", atencao: "border-atencao [&_svg]:text-atencao", mau: "border-mau [&_svg]:text-mau" };

export function Veredicto({ tom, mensagem, compacto }: { tom: Tom; mensagem: string; /** Para listas: sem moldura e com a letra do texto. */ compacto?: boolean }) {
  const Icone = ICONES[tom];
  return (
    <p className={`flex w-fit items-center font-semibold ${compacto ? "gap-1.5" : "gap-2 rounded-lg border-2 bg-card px-3 py-2 text-lg text-foreground"} ${CORES[tom]}`}>
      <Icone aria-hidden className="size-5 shrink-0" />
      {mensagem}
    </p>
  );
}
