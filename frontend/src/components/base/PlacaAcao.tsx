import type { ReactNode } from "react";
import type { Tom } from "@/types/ecra.types";

/** Como na estrada: verde para seguir, amarelo para corrigir, branco com orla vermelha para o que se fecha. Sem tom, é o azul da PlacaDirecao. O vazado é para o que não é o passo principal. */
const CORES: Record<Tom | "azul" | "vazado", { fora: string; aro: string }> = {
  bom: { fora: "bg-bom-forte text-white", aro: "border-white" }, atencao: { fora: "bg-sol text-marinho", aro: "border-marinho" }, mau: { fora: "bg-mau text-destructive", aro: "border-white bg-white" },
  azul: { fora: "bg-primary text-primary-foreground", aro: "border-white" }, vazado: { fora: "bg-primary text-primary", aro: "border-white bg-white" },
};
/** Um botão com o aspeto das placas do site. Tem sempre texto: a cor só ajuda. */
export function PlacaAcao({ tom, vazado, icone, children, largo, submeter, desativado, aoCarregar }: { tom?: Tom | null; vazado?: boolean; icone?: ReactNode; children: ReactNode; /** No telemóvel, ocupa a linha toda. */ largo?: boolean; submeter?: boolean; desativado?: boolean; aoCarregar?: () => void }) {
  const { fora, aro } = CORES[tom ?? (vazado ? "vazado" : "azul")];
  return (
    <button type={submeter ? "submit" : "button"} disabled={desativado} onClick={aoCarregar} className={`foco group flex min-h-11 cursor-pointer rounded-lg font-heading font-bold disabled:cursor-default disabled:opacity-50 ${largo ? "max-sm:w-full" : ""}`}>
      <span className={`flex flex-1 rounded-lg p-[2px] shadow-sm transition duration-200 group-enabled:group-hover:-translate-y-0.5 group-enabled:group-hover:shadow-md group-active:translate-y-0 motion-reduce:transform-none ${fora}`}>
        <span className={`flex flex-1 items-center justify-center gap-2 rounded-[0.4rem] border-2 px-3.5 [&_svg]:size-4.5 [&_svg]:shrink-0 [&_svg]:stroke-[2.5] ${aro}`}>{icone}{children}</span>
      </span>
    </button>
  );
}
