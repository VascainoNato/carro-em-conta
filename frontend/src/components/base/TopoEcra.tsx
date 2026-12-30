import type { ReactNode } from "react";

/** O princípio de todos os ecrãs do painel: o título e o texto à esquerda, as ações à direita e, por baixo, os filtros. */
export function TopoEcra({ id, titulo, texto, acoes, children }: { /** O da secção que ele nomeia, em aria-labelledby. */ id: string; titulo: string; texto: ReactNode; acoes?: ReactNode; /** Os filtros. */ children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="sobre-estrada min-w-0"><h1 id={id} className="scroll-mt-24 text-3xl font-bold tracking-tight max-sm:text-2xl">{titulo}</h1><p className="mt-1 text-muted-foreground">{texto}</p></div>
        {acoes && <div className="flex flex-wrap items-center gap-3 max-sm:w-full">{acoes}</div>}
      </div>
      {children}
    </div>
  );
}
