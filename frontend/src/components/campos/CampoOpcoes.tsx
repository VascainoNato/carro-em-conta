import { Seletor } from "@/components/campos/Seletor";
import { useFormularioAtual } from "@/stores/formulario.store";
import type { CampoOpcoes as Opcoes } from "@/types/ecra.types";

/** Uma escolha entre poucos caminhos, a toda a largura. Os campos que vêm a seguir mudam com ela. */
export function CampoOpcoes({ campo: c }: { campo: Opcoes }) {
  const alterar = useFormularioAtual((s) => s.alterar);
  return (
    <div className="min-w-0 sm:col-span-full">
      <Seletor nome={c.id} legenda={c.legenda} legendaVisivel opcoes={c.botoes} valor={c.valor} mudar={(valor) => alterar(c.id, valor)} />
      <p aria-live="polite" className="mt-2 text-sm text-muted-foreground empty:hidden">{c.ajuda}</p>
    </div>
  );
}
