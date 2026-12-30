import { CircleCheck } from "lucide-react";
import { Escolha } from "@/components/campos/CampoEscolha";
import { useInteresse } from "@/hooks/useInteresse";

/** Por baixo do resultado de um particular: o que pretende e quando. Mudar não faz outra consulta. "naJanela" mostra só os campos. */
export function Interesse({ consulta, naJanela }: { consulta: string | null; naJanela?: boolean }) {
  const i = useInteresse(consulta);
  if (!i) return null;
  return (
    <section aria-label="A sua intenção" className={naJanela ? "" : "mt-6 rounded-xl border bg-card p-4 md:p-5"}>
      {!naJanela && <><h2 className="font-heading text-lg font-semibold">A sua intenção</h2>
      <p className="mb-4 text-muted-foreground">Pode mudá-la quando quiser. O resultado não se altera.</p></>}
      <div className="grid items-start gap-x-5 gap-y-4 sm:grid-cols-2">{i.campos.map((c) => <Escolha key={c.id} campo={c} mudar={(valor) => i.mudar(c.id, valor)} />)}</div>
      <p role="status" className="mt-3 flex items-center gap-2 text-sm font-medium empty:hidden">{i.guardado && <><CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />Guardado.</>}</p>
      {i.erro && <p role="alert" className="mt-3 text-destructive">{i.erro}</p>}
    </section>
  );
}
