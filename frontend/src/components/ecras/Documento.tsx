import type { Seccao } from "@/types/documento.types";

interface Props { atualizado: string; aviso: string; seccoes: Seccao[] }

/** Texto longo com índice. Em ecrãs largos, o índice acompanha a leitura. */
export function Documento({ atualizado, aviso, seccoes }: Props) {
  return (
    <div className="contentor grid items-start gap-8 pt-8 md:pt-10 lg:grid-cols-[18rem_1fr] lg:gap-16">
      <nav aria-label="Índice" className="sobre-estrada lg:sticky lg:top-24">
        <p className="font-heading font-semibold">Nesta página</p>
        <ol className="mt-2 flex flex-col">
          {seccoes.map((s, i) => (
            <li key={s.id}><a href={`#${s.id}`} className="foco flex min-h-10 items-center rounded-sm text-muted-foreground hover:text-primary hover:underline">{i + 1}. {s.titulo}</a></li>
          ))}
        </ol>
      </nav>
      <div className="sobre-estrada max-w-[70ch]">
        <p className="text-muted-foreground">Última atualização: {atualizado}</p>
        <p role="note" className="mt-4 rounded-lg border border-atencao bg-atencao/10 px-4 py-3">{aviso}</p>
        {seccoes.map((s, i) => (
          <section key={s.id} id={s.id} className="scroll-mt-8 pt-9 lg:scroll-mt-16">
            <h2 className="text-xl font-bold tracking-tight md:text-2xl">{i + 1}. {s.titulo}</h2>
            {s.paragrafos.map((p) => <p key={p} className="mt-3 text-lg leading-relaxed">{p}</p>)}
            {s.pontos && <ul className="mt-3 flex list-disc flex-col gap-2 pl-6 text-lg leading-relaxed marker:text-primary">{s.pontos.map((p) => <li key={p}>{p}</li>)}</ul>}
          </section>
        ))}
      </div>
    </div>
  );
}
