import { CORES_MAPA } from "@/lib/cores";
import { legendaDoMapa, TONS_PIN, tomDosPedidos } from "@/lib/mapa3d";
import type { MapaPedidos } from "@/types/pedido.types";

/** O que as cores querem dizer. As antigas só entram quando estão no mapa. */
export function LegendaMapa({ dados: { espera, pontos } }: { dados: MapaPedidos }) {
  const nomes = legendaDoMapa(espera), comAntigas = pontos.some((p) => tomDosPedidos([p]).tom === "antigo");
  return (
    <ul aria-label="Legenda do mapa" className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
      {TONS_PIN.filter((t) => t !== "antigo" || comAntigas).map((t) => <li key={t} data-tom={t} className="pin-legenda flex items-center gap-1.5"><span aria-hidden className="flex size-4.5 items-center justify-center rounded-full text-xs font-bold">{t === "urgente" && "!"}</span>{nomes[t]}</li>)}
      <li className="flex items-center gap-1.5"><span aria-hidden className="size-4 rounded-sm border-2" style={{ background: CORES_MAPA.atende, borderColor: CORES_MAPA.limite }} />Distritos que atendo</li>
    </ul>
  );
}
