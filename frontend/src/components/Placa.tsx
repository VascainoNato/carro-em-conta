/** As 12 estrelas da União Europeia, em círculo e sempre direitas. */
const ESTRELAS = Array.from({ length: 12 }, (_, i) => ({ x: (50 + 38 * Math.sin((i * Math.PI) / 6)).toFixed(1), y: (50 - 38 * Math.cos((i * Math.PI) / 6)).toFixed(1) }));

/** O nome do site, ou outro texto, dentro de uma matrícula. O tamanho acompanha o da letra de quem a usa. */
export function Placa({ texto = "CarroEmConta" }: { texto?: string }) {
  return (
    <span className="flex w-fit items-stretch overflow-hidden rounded-[0.35em] border-[0.11em] border-marinho bg-white whitespace-nowrap">
      <span aria-hidden className="flex w-[1.35em] flex-col items-center justify-between bg-primary pt-[0.36em] pb-[0.3em] font-bold text-primary-foreground">
        <svg viewBox="0 0 100 100" className="size-[0.62em] fill-sol">
          {ESTRELAS.map((e, i) => <path key={i} transform={`translate(${e.x} ${e.y})`} d="M0-10 2.4-3.2 9.5-3.1 3.8 1.2 5.9 8.1 0 4-5.9 8.1-3.8 1.2-9.5-3.1-2.4-3.2z" />)}
        </svg>
        <span className="text-[0.55em] leading-none">P</span>
      </span>
      <span className="px-[0.55em] py-[0.2em] font-heading leading-[1.55] font-bold tracking-tight text-marinho">{texto}</span>
    </span>
  );
}
