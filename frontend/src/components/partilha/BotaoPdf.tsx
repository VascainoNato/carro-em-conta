import { FileDown } from "lucide-react";
import { Carro } from "@/components/cenas/Carro";
import { Button } from "@/components/ui/button";

/** O aspeto dos dois botões do PDF: ver e descarregar. */
export const BOTAO_PDF = "h-11 w-full gap-2 border-primary/50 bg-card px-4 text-base text-primary hover:border-primary hover:bg-secondary hover:text-primary";

/** Enquanto o PDF se prepara, o carro anda dentro do botão. */
export function BotaoPdf({ rotulo = "Descarregar PDF", aPreparar, erro, descarregar }: { rotulo?: string; aPreparar: boolean; erro: string | null; descarregar: () => void }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Button variant="outline" aria-busy={aPreparar} className={BOTAO_PDF} onClick={() => { if (!aPreparar) descarregar(); }}>
        {aPreparar ? <span className="envio-mini w-9"><Carro rodas="envio-roda" /></span> : <FileDown aria-hidden className="size-5" />}
        <span aria-live="polite">{aPreparar ? "A preparar…" : rotulo}</span>
      </Button>
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    </div>
  );
}
