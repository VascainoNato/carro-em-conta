import { useId } from "react";
import { Campo } from "@/components/campos/Campo";
import { useFormularioAtual } from "@/stores/formulario.store";
import type { CampoEscolha as Escolha } from "@/types/ecra.types";

export function CampoEscolha({ campo }: { campo: Escolha }) {
  const alterar = useFormularioAtual((s) => s.alterar);
  // O Next mantém escondidas as páginas anteriores: um id fixo ficaria repetido.
  const id = useId();
  return (
    <Campo id={id} rotulo={campo.rotulo} erro={campo.erro}>
      <select id={id} value={campo.valor} disabled={campo.desativado} onChange={(e) => alterar(campo.id, e.target.value)}
        aria-invalid={Boolean(campo.erro)} aria-describedby={campo.erro && `${id}-nota`}
        className="lista h-11 w-full rounded-lg border border-input bg-card pl-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:bg-destructive/5 aria-invalid:ring-3 aria-invalid:ring-destructive/20">
        {campo.opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
      </select>
    </Campo>
  );
}
