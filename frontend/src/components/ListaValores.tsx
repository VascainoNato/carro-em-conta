/** Nome à esquerda, valor à direita. A linha do resultado fica a negrito. */
export function ListaValores({ linhas }: { linhas: { rotulo: string; valor: string | null; resultado?: boolean }[] }) {
  return (
    <dl className="divide-y">
      {linhas.map((l) => (
        <div key={l.rotulo} className={`flex justify-between gap-4 py-2.5 ${l.resultado ? "font-semibold" : ""}`}>
          <dt>{l.rotulo}</dt>
          <dd className={`text-right tabular-nums ${l.valor ? "" : "text-muted-foreground"}`}>{l.valor ?? "Por preencher"}</dd>
        </div>
      ))}
    </dl>
  );
}
