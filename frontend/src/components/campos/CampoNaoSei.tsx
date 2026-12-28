import type { ReactNode } from "react";
import { Interruptor } from "@/components/campos/Interruptor";

/** Um campo que se pode não saber. Com a roda ligada, fica inativo e segue vazio; ao desligar, volta o que estava escrito. */
export function CampoNaoSei({ rotulo, ligado, mudar, children }: { /** O nome do campo, para o leitor de ecrã dizer o que não se sabe. */ rotulo: string; ligado: boolean; mudar: (ligado: boolean) => void; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <fieldset disabled={ligado} className="min-w-0 transition-opacity disabled:opacity-50 motion-reduce:transition-none">{children}</fieldset>
      <label className="mt-1 flex min-h-11 w-fit cursor-pointer items-center gap-3 font-medium"><Interruptor ligado={ligado} mudar={mudar} /><span>Não sei<span className="sr-only"> ({rotulo})</span></span></label>
    </div>
  );
}
