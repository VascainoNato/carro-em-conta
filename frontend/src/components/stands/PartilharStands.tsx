import { CircleCheck, Send } from "lucide-react";
import Link from "next/link";
import { IconeStand } from "@/components/base/IconesFerramenta";
import { Janela } from "@/components/base/Janela";
import { ListaValores } from "@/components/base/ListaValores";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { useStands } from "@/hooks/useStands";
import { estiloPagina } from "@/lib/cores";
import type { EntradaAvaliacao } from "@/types/avaliacao.types";

/** Por baixo do resultado de um particular: dar os seus contactos a stands da zona. Nada segue antes de confirmar, e a janela mostra tudo o que segue. */
export function PartilharStands({ consulta, entrada }: { consulta: string | null; entrada: EntradaAvaliacao | null }) {
  const s = useStands(consulta, entrada);
  if (!s) return null;
  return (
    <section aria-label="Stands da zona" className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4 md:p-5">
      <div className="flex min-w-0 flex-1 basis-72 items-center gap-4">
        <IconeStand className="size-9 shrink-0" style={estiloPagina("consultas")} />
        <div>
          <h2 className="font-heading text-lg font-semibold">Stands da sua zona</h2>
          {s.faltam && <p className="text-muted-foreground">Pode enviar esta consulta e o seu contacto a stands perto de si. Escolhe quais, antes de enviar.</p>}
          {s.enviados && <p role="status" className="mt-1 flex items-start gap-2 font-medium wrap-anywhere"><CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-bom" />{s.enviados}</p>}
        </div>
      </div>
      {s.faltam && <PlacaAcao largo vazado aoCarregar={s.abrir}>Escolher stands</PlacaAcao>}
      <Janela aberta={s.aberta} fechar={s.fechar} titulo="Partilhar com stands da zona" texto="Cada stand escolhido recebe um email e pode responder-lhe diretamente.">
        <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); s.enviar(); }}>
          <fieldset className="flex min-w-0 flex-col gap-1">
            <legend className="mb-1 font-heading text-lg font-semibold">Quem recebe</legend>
            {s.stands.map((x) => (
              <label key={x.id} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg p-2 hover:bg-muted has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
                <input type="checkbox" className="ml-1 size-5 shrink-0 accent-primary outline-none" checked={x.escolhido} onChange={() => s.alternar(x.id)} disabled={s.aEnviar} />
                <span className="min-w-0"><span className="block font-semibold wrap-anywhere">{x.nome}</span><span className="block text-sm text-muted-foreground">{x.local}</span></span>
              </label>
            ))}
          </fieldset>
          <div><h3 className="font-heading text-lg font-semibold">O que enviamos</h3><ListaValores linhas={s.seguem} /><p className="mt-1 text-sm text-muted-foreground">Os preços e as contas desta consulta não são enviados. Depois do envio, não é possível anular.</p></div>
          {s.erro && <p role="alert" className="text-destructive">{s.erro}</p>}
          <PlacaAcao submeter icone={<Send aria-hidden />} desativado={s.aEnviar || !s.quantos}>{s.aEnviar ? "A enviar…" : s.quantos > 1 ? `Enviar a ${s.quantos} stands` : "Enviar a 1 stand"}</PlacaAcao>
          <p className="text-sm text-muted-foreground">Se não quiser ver esta opção, mude-a nas <Link href="/painel/conta#preferencias" className="foco rounded-sm font-medium text-primary underline">preferências da conta</Link>.</p>
        </form>
      </Janela>
    </section>
  );
}
