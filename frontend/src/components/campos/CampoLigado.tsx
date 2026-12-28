import type { ReactNode } from "react";
import { Interruptor } from "@/components/campos/Interruptor";
import { useFormularioAtual } from "@/stores/formulario.store";

/** Um filtro que só conta quando a roda está ligada. Ligado, abre os seus campos por baixo; ao desligar, o que se escreveu fica guardado. "id" é o campo que guarda a escolha. */
export function CampoLigado({ id, rotulo, ligado, children }: { id: string; rotulo: string; ligado: boolean; children: ReactNode }) {
  const alterar = useFormularioAtual((s) => s.alterar);
  return (
    <div role="group" aria-label={rotulo} className={`min-w-0 rounded-lg border px-4 py-1.5 transition-colors ${ligado ? "border-primary/40 bg-secondary/40" : ""}`}>
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-heading font-semibold">{rotulo}<Interruptor ligado={ligado} mudar={(sim) => alterar(id, sim ? "sim" : "")} /></label>
      {ligado && <div className="pt-1 pb-3">{children}</div>}
    </div>
  );
}
