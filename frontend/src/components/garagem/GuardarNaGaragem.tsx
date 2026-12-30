import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { IconeGaragem } from "@/components/base/IconesFerramenta";
import { useGuardarNaGaragem } from "@/hooks/useGaragem";
import { estiloPagina } from "@/lib/cores";

/** Por baixo do resultado: seguir o preço de mercado deste carro. Não aparece a quem não o pode fazer, nem sem um modelo e um ano certos. */
export function GuardarNaGaragem({ consulta, carro }: { consulta: string | null; carro: { modelo: string | null; ano: number | null } | null }) {
  const g = useGuardarNaGaragem(consulta, carro);
  if (!g) return null;
  return (
    <section aria-label="Garagem" className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4 md:p-5">
      <div className="flex min-w-0 flex-1 basis-72 items-center gap-4">
        <IconeGaragem className="size-9 shrink-0" style={estiloPagina("garagem")} />
        <div><h2 className="font-heading text-lg font-semibold">Seguir o preço deste veículo</h2><p className="text-muted-foreground">{g.daLoja ? "Guarde-o na garagem da loja para acompanhar o preço de mercado e os dias no stand." : "Guarde-o na sua garagem para acompanhar o preço de mercado."}</p></div>
      </div>
      {g.href ? <p role="status" className="flex flex-wrap items-center gap-x-3 font-medium"><CircleCheck aria-hidden className="size-5 text-bom" />Está na garagem.<Link href={g.href} className="foco flex min-h-11 items-center rounded-sm text-primary hover:underline">Ver o veículo</Link></p>
        : <PlacaAcao largo desativado={g.aGuardar} aoCarregar={g.guardar}>{g.aGuardar ? "A guardar…" : "Guardar na garagem"}</PlacaAcao>}
      {g.erro && <p role="alert" className="w-full text-destructive">{g.erro}</p>}
    </section>
  );
}
