import { useNumeros } from "@/hooks/useConsultas";

/** Os números do painel, lado a lado também no telemóvel. */
export function NumerosPainel() {
  const numeros = useNumeros();
  if (!numeros.length) return null;
  return (
    <dl className="grid grid-cols-3 divide-x rounded-xl border bg-card">
      {numeros.map((n) => (
        <div key={n.id} className="flex min-w-0 flex-col px-3 py-4 sm:px-5 lg:px-6 lg:py-5">
          <dt className="text-sm text-muted-foreground sm:text-base">{n.rotulo}</dt>
          <dd className="mt-auto pt-1 font-heading text-2xl leading-tight font-bold tracking-tight tabular-nums lg:text-3xl">{n.valor}</dd>
          <dd className="text-sm text-muted-foreground max-sm:hidden">{n.detalhe}</dd>
        </div>
      ))}
    </dl>
  );
}
