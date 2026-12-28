import { CircleAlert } from "lucide-react";
import { ListaCampos } from "@/components/campos/ListaCampos";
import type { CampoEscolha, CampoFormulario, CampoIntervalo, CampoOpcoes, CampoTexto } from "@/types/ecra.types";
import type { Ponto } from "@/types/processo.types";

export interface VistaPonto { id: Ponto; nome: string; /** O valor de agora, ou o que se escreve nele. */ detalhe: string; marcado: boolean; campos: (CampoEscolha | CampoFormulario | CampoIntervalo | CampoOpcoes | CampoTexto)[] }
/** O gerente escolhe o que quer alterar, e cada ponto abre só o seu campo. */
export function PontosAlterar({ pontos, erro, marcar }: { pontos: VistaPonto[]; erro?: string; marcar: (ponto: Ponto) => void }) {
  return (
    <fieldset className="min-w-0" aria-describedby={erro ? "pontos-erro" : undefined}>
      <legend className="mb-3 font-heading text-lg font-semibold">O que quer alterar?</legend>
      <ul className="flex flex-col gap-2">
        {pontos.map((p) => (
          <li key={p.id} className={`rounded-xl border transition-colors ${p.marcado ? "border-primary bg-secondary/40" : erro ? "border-destructive" : "hover:border-primary"}`}>
            <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2">
              <input type="checkbox" aria-label={p.nome} aria-invalid={Boolean(erro)} className="size-5 shrink-0 cursor-pointer accent-primary" checked={p.marcado} onChange={() => marcar(p.id)} />
              <span className="min-w-0"><span className="block font-semibold">{p.nome}</span><span className="block text-sm text-muted-foreground tabular-nums">{p.detalhe}</span></span>
            </label>
            {p.marcado && p.campos.length > 0 && <div className="flex flex-col gap-4 px-3 pt-1 pb-4"><ListaCampos campos={p.campos} /></div>}
          </li>
        ))}
      </ul>
      {erro && <p id="pontos-erro" className="campo-erro mt-2 flex items-start gap-1.5 text-sm font-medium text-destructive"><CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{erro}</p>}
    </fieldset>
  );
}
