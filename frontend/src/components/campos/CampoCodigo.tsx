import type { Ref } from "react";

interface Props { id: string; ref?: Ref<HTMLInputElement>; valor: string; erro: boolean; descricao: string; escrever: (texto: string) => void }

/** O código escreve-se numa matrícula: seis casas, duas a duas. Por cima há um só campo, para se poder colar e o telemóvel sugerir o código do email. */
export function CampoCodigo({ id, ref, valor, erro, descricao, escrever }: Props) {
  return (
    <div data-erro={erro || undefined}
      className="group relative flex h-18 items-stretch overflow-hidden rounded-xl border-3 border-marinho bg-white transition-shadow focus-within:ring-4 focus-within:ring-ring/50 data-erro:border-destructive data-erro:ring-destructive/20 sm:h-20">
      <span aria-hidden className="flex w-9 shrink-0 items-end justify-center bg-primary pb-2 font-heading font-bold text-primary-foreground sm:w-11">P</span>
      <span aria-hidden className="flex flex-1 items-center justify-evenly px-1 font-heading text-4xl font-bold text-marinho tabular-nums sm:text-5xl">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="contents">
            {(i === 2 || i === 4) && <span className="h-1 w-2 rounded-full bg-marinho sm:w-3" />}
            <span className={`flex h-12 w-[12%] items-center justify-center border-b-3 sm:h-14 ${i === valor.length ? "border-marinho-texto group-focus-within:border-primary" : valor[i] ? "border-transparent" : "border-marinho-texto"}`}>{valor[i]}</span>
          </span>
        ))}
      </span>
      <input ref={ref} id={id} type="text" inputMode="numeric" autoComplete="one-time-code" value={valor} aria-invalid={erro} aria-describedby={descricao}
        onChange={(e) => escrever(e.target.value)}
        // O cursor não se vê: fica sempre no fim, para se continuar ou apagar a partir daí.
        onSelect={(e) => { const c = e.currentTarget; if (c.selectionStart === c.selectionEnd && c.selectionStart !== c.value.length) c.setSelectionRange(c.value.length, c.value.length); }}
        className="absolute inset-0 size-full cursor-text opacity-0" />
    </div>
  );
}
