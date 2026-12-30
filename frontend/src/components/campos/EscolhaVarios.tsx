import type { Opcao } from "@/types/ecra.types";

/** Como a EscolhaModelo, mas podem escolher-se várias. O visto diz o mesmo que a cor. */
export function EscolhaVarios({ legenda, opcoes, valores, alternar }: { legenda: string; opcoes: Opcao[]; valores: string[]; alternar: (valor: string) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-heading font-semibold">{legenda}</legend>
      <div className="flex flex-wrap gap-2">
        {opcoes.map((o) => (
          <label key={o.valor} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 font-medium transition-colors hover:border-primary has-checked:border-primary has-checked:bg-secondary has-checked:text-primary has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2">
            <input type="checkbox" className="size-4.5 shrink-0 cursor-pointer accent-primary outline-none" checked={valores.includes(o.valor)} onChange={() => alternar(o.valor)} />{o.rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
