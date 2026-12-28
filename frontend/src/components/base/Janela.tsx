import { Dialog } from "@base-ui/react/dialog";
import { cn } from "cn";
import { X } from "lucide-react";
import type { ReactNode } from "react";

/** Janela por cima da página. Fecha com Esc, no X ou ao clicar fora. "larga" é para documentos: ocupa o ecrã todo no telemóvel, e quem a usa trata do scroll. */
export function Janela({ aberta, larga, titulo, texto, fechar, focoFinal, children }: { aberta: boolean; /** Para onde vai o cursor ao fechar. Sem isto, volta ao botão que a abriu. */ focoFinal?: () => HTMLElement | boolean; larga?: boolean; titulo: string; texto: ReactNode; fechar: () => void; children: ReactNode }) {
  return (
    <Dialog.Root open={aberta} onOpenChange={(abrir) => { if (!abrir) fechar(); }}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-marinho/70 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup finalFocus={focoFinal} className={cn("fixed top-1/2 left-1/2 z-40 -translate-1/2 bg-card shadow-xl outline-none transition duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
          larga ? "flex h-dvh w-full flex-col overflow-hidden md:h-[calc(100dvh-3rem)] md:w-[calc(100%-3rem)] md:max-w-4xl md:rounded-2xl" : "max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl p-5 md:p-7")}>
          <div className={cn("flex items-start justify-between gap-3", larga ? "px-4 py-3 md:px-6 md:py-4" : "mb-5")}>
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
