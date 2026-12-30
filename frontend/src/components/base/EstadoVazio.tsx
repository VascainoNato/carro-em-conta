import type { ReactNode } from "react";

/** Quando ainda não há nada para mostrar: o que vai aparecer aqui e, no máximo, uma ação. */
export function EstadoVazio({ icone, titulo, texto, nivel: Titulo = "h2", children }: { icone?: ReactNode; titulo: string; texto: ReactNode; nivel?: "h2" | "h3"; /** A ação. */ children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border bg-card px-5 py-10 text-center md:py-14">
      {icone && <span aria-hidden className="mb-3 flex size-14 items-center justify-center rounded-xl bg-secondary text-primary [&_svg]:size-8">{icone}</span>}
      <Titulo className="text-lg font-semibold tracking-tight">{titulo}</Titulo>
      <p className="max-w-prose text-muted-foreground">{texto}</p>
      {children && <div className="mt-5 max-sm:w-full">{children}</div>}
    </div>
  );
}
