import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

/** Janela por cima da página. Fecha com Esc, no X ou ao clicar fora. */
export function Janela({ aberta, titulo, texto, fechar, children }: { aberta: boolean; titulo: string; texto: string; fechar: () => void; children: ReactNode }) {
  return (
    <Dialog.Root open={aberta} onOpenChange={(abrir) => { if (!abrir) fechar(); }}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-marinho/70 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-40 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-1/2 overflow-y-auto rounded-2xl bg-card p-5 shadow-xl outline-none transition duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none md:p-7">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-2xl font-bold tracking-tight text-balance">{titulo}</Dialog.Title>
              <Dialog.Description className="mt-1 text-muted-foreground">{texto}</Dialog.Description>
            </div>
            <Dialog.Close aria-label="Fechar" className="foco -mt-1 -mr-1 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-muted"><X aria-hidden className="size-5" /></Dialog.Close>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
