import { useId } from "react";
import type { Opcao } from "@/types/ecra.types";

interface Props<T extends string> { legenda: string; legendaOculta?: boolean; opcoes: Opcao<T>[]; valor: T; mudar: (valor: T) => void }

/** Botões que passam para a linha seguinte quando não cabem. Para duas ou três opções curtas, ver Seletor. */
export function EscolhaModelo<T extends string>({ legenda, legendaOculta, opcoes, valor, mudar }: Props<T>) {
  // O Next mantém escondidas as páginas anteriores: com um nome fixo, os botões delas juntavam-se a estes.
  const nome = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={legendaOculta ? "sr-only" : "mb-2 font-heading font-semibold"}>{legenda}</legend>
      <div className="flex flex-wrap gap-2">
        {opcoes.map((o) => (
          <label key={o.valor}
            className="flex min-h-11 cursor-pointer items-center rounded-lg border bg-card px-4 font-medium transition-colors hover:border-primary has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2">
            <input type="radio" name={nome} className="sr-only" checked={valor === o.valor} onChange={() => mudar(o.valor)} />
            {o.rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
