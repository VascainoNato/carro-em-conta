import { useId, useState, type ChangeEvent } from "react";
import { Campo } from "@/components/Campo";
import { Input } from "@/components/ui/input";
import { aplicarMascara, completar, posicaoCursor, sufixoDe } from "@/lib/mascara";
import { useFormularioAtual } from "@/stores/formulario.store";
import type { CampoFormulario } from "@/types/ecra.types";

export function CampoNumero({ campo }: { campo: CampoFormulario }) {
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
    <Campo id={id} rotulo={campo.rotulo} erro={campo.erro} ajuda={campo.ajuda}>
      <div className="relative">
        <Input id={id} inputMode={campo.mascara === "euros" ? "decimal" : "numeric"} autoComplete={campo.autoComplete ?? "off"} className="h-11 pr-9 text-base tabular-nums"
          value={aEscrever ? valor : completar(valor, campo.mascara)} onChange={escrever} onBlur={() => { setAEscrever(false); conferir(campo.id); }}
          aria-invalid={Boolean(campo.erro)} aria-describedby={campo.erro || campo.ajuda ? `${id}-nota` : undefined} />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">{sufixoDe(campo.mascara)}</span>
      </div>
    </Campo>
  );
}
