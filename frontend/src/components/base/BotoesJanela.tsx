import type { ReactNode } from "react";

/** Os botões no fundo de uma janela: à direita, primeiro o que desiste e no fim o que avança. No telemóvel ocupam a linha toda, com o que avança em cima. */
export function BotoesJanela({ children }: { children: ReactNode }) {
  return <div data-botoes-janela className="flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:justify-end">{children}</div>;
}
