import { useId, useState, type ChangeEvent } from "react";
import { Campo } from "@/components/campos/Campo";
import { Input } from "@/components/ui/input";
import { aplicarMascara, completar, posicaoCursor, sufixoDe, temDecimais } from "@/lib/mascara";
import { useFormularioAtual } from "@/stores/formulario.store";
import type { CampoFormulario } from "@/types/ecra.types";

/** Escolher como se escreve o valor, por baixo do campo. */
function Unidades({ legenda, valor, opcoes, mudar }: Omit<NonNullable<CampoFormulario["unidades"]>, "id"> & { mudar: (valor: string) => void }) {
  const grupo = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{legenda}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-0.5 rounded-lg bg-muted p-0.5">
        {opcoes.map((o) => (
          <label key={o.valor} title={o.nome} className="flex min-h-11 cursor-pointer items-center justify-center rounded-md px-1 text-center text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground has-checked:bg-card has-checked:text-primary has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-ring">
            <input type="radio" name={grupo} aria-label={o.nome} className="sr-only" checked={valor === o.valor} onChange={() => mudar(o.valor)} />
            <span aria-hidden>{o.rotulo}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** "dentro" põe o nome dentro da caixa. "nota" é o id de uma ajuda escrita fora do campo. */
export function CampoNumero({ campo, dentro, nota }: { campo: CampoFormulario; dentro?: boolean; nota?: string }) {
  const alterar = useFormularioAtual((s) => s.alterar), conferir = useFormularioAtual((s) => s.conferir);
  // O Next mantém escondidas as páginas anteriores: um id fixo ficaria repetido.
  const id = useId();
  // Só muda ao escrever, não ao entrar no campo: mudar o texto nessa altura desfazia a seleção.
  const [aEscrever, setAEscrever] = useState(false);
  const valor = aplicarMascara(campo.valor, campo.mascara);

  function escrever({ target }: ChangeEvent<HTMLInputElement>) {
    const novo = aplicarMascara(target.value, campo.mascara);
    const cursor = posicaoCursor(target.value, target.selectionStart ?? target.value.length, novo);
    // Escrever já no campo evita que o cursor salte para o fim quando se corrige a meio.
    target.value = novo;
    target.setSelectionRange(cursor, cursor);
    setAEscrever(true);
    alterar(campo.id, novo);
  }

  return (
    <Campo id={id} rotulo={campo.rotulo} erro={campo.erro} ajuda={campo.ajuda} dentro={dentro}>
      <div className="flex flex-col gap-2">
        <div className="relative">
          <Input id={id} inputMode={temDecimais(campo.mascara) ? "decimal" : "numeric"} autoComplete={campo.autoComplete ?? "off"} className={`h-11 text-base tabular-nums ${dentro ? "pr-8 pl-10" : "pr-9"}`}
            value={aEscrever ? valor : completar(valor, campo.mascara)} onChange={escrever} onBlur={() => { setAEscrever(false); conferir(campo.id); }}
            aria-invalid={Boolean(campo.erro)} aria-describedby={campo.erro || campo.ajuda ? `${id}-nota` : nota} />
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">{sufixoDe(campo.mascara)}</span>
        </div>
        {campo.unidades && <Unidades {...campo.unidades} mudar={(valor) => { setAEscrever(false); alterar(campo.unidades!.id, valor); }} />}
      </div>
    </Campo>
  );
}
