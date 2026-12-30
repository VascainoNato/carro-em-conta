import { CircleCheck } from "lucide-react";
import { usePendenteStore } from "@/stores/pendente.store";

/** A entrar ou a criar conta, lembra que há um resultado à espera. */
export function ConsultaGuardada() {
  if (!usePendenteStore((s) => s.guardada)) return null;
  return <p role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-primary/40 bg-secondary p-3"><CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-bom" /><span><strong className="font-semibold">A sua consulta está guardada.</strong> O resultado abre a seguir.</span></p>;
}
