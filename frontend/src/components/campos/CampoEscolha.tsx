import { useId } from "react";
import { Campo } from "@/components/campos/Campo";
import { agrupar } from "@/lib/grupos";
import { useFormularioAtual } from "@/stores/formulario.store";
import type { CampoEscolha as Dados } from "@/types/ecra.types";

/** Uma lista de onde se escolhe uma opção, fora de um formulário. */
export function Escolha({ campo, mudar }: { campo: Dados; mudar: (valor: string) => void }) {
  // O Next mantém escondidas as páginas anteriores: um id fixo ficaria repetido.
  const id = useId();
  return (
    <Campo id={id} rotulo={campo.rotulo} erro={campo.erro}>
      <select id={id} value={campo.valor} disabled={campo.desativado} onChange={(e) => mudar(e.target.value)}
        aria-invalid={Boolean(campo.erro)} aria-describedby={campo.erro && `${id}-nota`}
        className="lista h-11 w-full rounded-lg border border-input bg-card pl-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:bg-destructive/5 aria-invalid:ring-3 aria-invalid:ring-destructive/20">
        {agrupar(campo.opcoes).map(({ nome, opcoes }) => {
          const linhas = opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>);
          return nome ? <optgroup key={nome} label={nome}>{linhas}</optgroup> : linhas;
        })}
      </select>
    </Campo>
  );
}

export function CampoEscolha({ campo }: { campo: Dados }) {
  const alterar = useFormularioAtual((s) => s.alterar);
  return <Escolha campo={campo} mudar={(valor) => alterar(campo.id, valor)} />;
}
