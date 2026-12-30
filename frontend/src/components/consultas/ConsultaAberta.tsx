import { History } from "lucide-react";
import { montarConsulta } from "@/hooks/useConsultas";
import type { Consulta } from "@/types/consulta.types";

interface Props { consulta: Consulta | undefined; /** Se o resultado inteiro ficou guardado. */ visto: boolean; /** O que mais há a dizer neste ecrã. */ nota?: string }

/** Por cima do resultado de uma consulta já feita: de quando é. As de antes de se guardar o resultado inteiro só têm a resposta principal. */
export function ConsultaAberta({ consulta, visto, nota }: Props) {
  if (!consulta) return null;
  const c = montarConsulta(consulta, new Date());
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border border-primary/40 bg-secondary p-4">
      <History aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
      <div className="min-w-0">
      {consulta.nome && <p className="font-semibold wrap-anywhere">{consulta.nome}</p>}
      {visto ? <p><strong className="font-semibold">Consulta feita: {c.quando}.</strong> Os preços e os veículos são os desse momento. {nota}</p> : <p><strong className="font-semibold">Consulta feita: {c.quando}.</strong> {c.rotulo} nessa altura: <strong className="font-semibold tabular-nums">{c.valor}</strong>{c.veredicto && ` (${c.veredicto.mensagem})`}. Desta consulta só ficou guardada essa resposta: em baixo está o resultado com os preços de hoje. {nota}</p>}
      </div>
    </div>
  );
}

const osso = "rounded-xl bg-muted";
/** Enquanto o resultado não chega. */
export function AbrirConsulta() {
  return (
    <div role="status">
      <span className="sr-only">A carregar a sua consulta…</span>
      <div aria-hidden className="flex flex-col gap-6 motion-safe:animate-pulse"><span className={`h-64 ${osso}`} /><span className="grid gap-6 md:grid-cols-2"><span className={`h-56 ${osso}`} /><span className={`h-56 ${osso}`} /></span></div>
    </div>
  );
}
