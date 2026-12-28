import { useId } from "react";
import { CampoNumero } from "@/components/campos/CampoNumero";
import { useFormularioAtual } from "@/stores/formulario.store";
import type { CampoIntervalo as Intervalo } from "@/types/ecra.types";

/**
 * Um valor exato ou, com a caixa marcada, um intervalo. Ao desmarcar, volta o que já lá estava escrito.
 * Marcar não muda a altura: o nome, os campos e a caixa ficam nas mesmas linhas, alinhados com o campo do lado.
 */
export function CampoIntervalo({ campo: c }: { campo: Intervalo }) {
  const alterar = useFormularioAtual((s) => s.alterar), nota = useId();
  const ajuda = c.marcado ? c.ajuda : c.exato?.ajuda, descrito = ajuda ? nota : undefined;
  const caixa = c.caixa && (
    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3">
      <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={c.marcado} onChange={(e) => alterar(c.id, e.target.checked ? "intervalo" : "")} />
      {c.caixa}
    </label>
  );
  return (
    <div data-intervalo={c.tipo} className={`flex min-w-0 flex-col gap-1 ${c.exato ? "" : "sm:col-span-full"}`}>
      {/* Sem valor exato, a caixa vem primeiro e o intervalo abre por baixo: assim não foge de onde se clicou. */}
      {!c.exato && caixa}
      {c.marcado ? (
        <fieldset className={`min-w-0 ${c.exato ? "" : "sm:max-w-md"}`}>
          <legend className="mb-1.5 text-sm leading-none font-medium">{c.rotulo}</legend>
          <div className="grid grid-cols-2 items-start gap-2">{c.limites.map((l) => <CampoNumero key={l.id} campo={l} dentro nota={descrito} />)}</div>
        </fieldset>
      ) : c.exato && <CampoNumero campo={{ ...c.exato, ajuda: undefined }} nota={descrito} />}
      {c.exato && caixa}
      {ajuda && <p id={nota} className="text-sm text-muted-foreground">{ajuda}</p>}
    </div>
  );
}
