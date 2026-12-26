import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";

interface Props { id: string; rotulo: string; erro?: string; ajuda?: string; children: ReactNode }

/** Nome, controlo e mensagem por baixo: igual em todos os campos. */
export function Campo({ id, rotulo, erro, ajuda, children }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className={erro ? "text-destructive" : undefined}>{rotulo}</Label>
      {children}
      {erro
        ? <p id={`${id}-nota`} className="campo-erro flex items-start gap-1.5 text-sm font-medium text-destructive"><CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{erro}</p>
        : ajuda && <p id={`${id}-nota`} className="text-sm text-muted-foreground">{ajuda}</p>}
    </div>
  );
}
