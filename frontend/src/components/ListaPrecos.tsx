/** Preços em destaque, cada um com uma frase que o explica. */
export function ListaPrecos({ precos }: { precos: { rotulo: string; valor: string; detalhe: string; destaque?: boolean }[] }) {
  return (
    <dl className="divide-y">
      {precos.map((p) => (
        <div key={p.rotulo} className="py-4 last:pb-0">
          <dt className={p.destaque ? "font-semibold text-primary" : ""}>{p.rotulo}</dt>
          <dd className="font-heading text-2xl font-semibold">{p.valor}</dd>
          <dd className="text-sm text-muted-foreground">{p.detalhe}</dd>
        </div>
      ))}
    </dl>
  );
}
