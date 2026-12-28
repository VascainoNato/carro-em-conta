import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props { sentido: "tras" | "frente"; texto: string; desativado?: boolean; aoCarregar: () => void }

/** Uma placa em forma de seta, da mesma família da PlacaDirecao: aponta para onde se vai na lista. Com pouco espaço, fica só a seta. */
export function PlacaSeta({ sentido, texto, desativado, aoCarregar }: Props) {
  const Seta = sentido === "tras" ? ChevronLeft : ChevronRight;
  return (
    <button type="button" className="placa-seta foco" data-sentido={sentido} disabled={desativado} onClick={aoCarregar}>
      <span className="placa-seta-aro"><span className="placa-seta-fundo">
        <Seta aria-hidden strokeWidth={3} className={`size-4 ${sentido === "frente" ? "order-last" : ""}`} /><span className="sr-only @sm:not-sr-only">{texto}</span>
      </span></span>
    </button>
  );
}
