import { useId } from "react";
import type { Opcao } from "@/types/ecra.types";

interface Props<T extends string> { nome: string; legenda: string; legendaVisivel?: boolean; opcoes: Opcao<T>[]; valor: T; mudar: (valor: T) => void }

export function Seletor<T extends string>({ nome, legenda, legendaVisivel, opcoes, valor, mudar }: Props<T>) {
  // O Next mantém escondidas as páginas anteriores: só com o nome, os botões delas juntavam-se a estes.
  const grupo = `${nome}-${useId()}`;
  return (
    <fieldset className="min-w-0">
      <legend className={legendaVisivel ? "mb-3 font-heading text-lg font-semibold" : "sr-only"}>{legenda}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-muted p-1">
        {opcoes.map((o) => (
          <label key={o.valor}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-md px-1 text-center sm:px-3 font-medium has-checked:bg-card has-checked:text-primary has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-ring">
            <input type="radio" name={grupo} className="sr-only" checked={valor === o.valor} onChange={() => mudar(o.valor)} />
            {o.rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
