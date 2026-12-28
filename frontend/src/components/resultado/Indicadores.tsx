import type { Indicador } from "@/types/ecra.types";

export function Indicadores({ itens }: { itens: Indicador[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3 xl:grid-cols-5">
      {itens.map((i) => (
        <div key={i.id} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-sm text-muted-foreground">{i.rotulo}</dt>
          <dd className="font-heading text-xl leading-snug font-semibold">{i.valor}</dd>
          {i.detalhe && <dd className="text-sm text-muted-foreground">{i.detalhe}</dd>}
        </div>
      ))}
    </dl>
  );
}
