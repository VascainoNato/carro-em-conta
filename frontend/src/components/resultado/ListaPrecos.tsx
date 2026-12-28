import { Luz } from "@/components/resultado/Semaforo";
import type { Tom } from "@/types/ecra.types";

const FUNDO: Record<Tom, string> = { bom: "bg-bom/10", atencao: "bg-atencao/15", mau: "bg-mau/10" };

/** Preços em destaque, cada um com uma frase que o explica. "tom" é a luz do semáforo, e "aqui" diz que o preço da pessoa está nesta linha. */
export function ListaPrecos({ precos }: { precos: { rotulo: string; valor: string; detalhe: string; tom?: Tom; aqui?: string | null }[] }) {
  return (
    <dl className="divide-y [&>[data-aqui]+div]:border-transparent">
      {precos.map((p) => (
        <div key={p.rotulo} data-aqui={p.aqui ? "" : undefined} className={`py-4 ${p.aqui && p.tom ? `-mx-3 rounded-lg border-transparent px-3 ${FUNDO[p.tom]}` : "last:pb-0"}`}>
          <dt className="flex items-center gap-2 font-medium">{p.tom && <Luz tom={p.tom} />}{p.rotulo}</dt>
          <dd className="font-heading text-2xl font-semibold">{p.valor}</dd>
          <dd className="text-sm text-muted-foreground">{p.detalhe}</dd>
          {p.aqui && <dd className="mt-1 font-semibold">{p.aqui}</dd>}
        </div>
      ))}
    </dl>
  );
}
