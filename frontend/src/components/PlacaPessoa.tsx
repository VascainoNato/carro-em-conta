/** Cada pessoa da loja tem a sua matrícula, com as iniciais. Sem acesso, fica apagada. */
export const PlacaPessoa = ({ texto, apagada }: { texto: string; apagada?: boolean }) => (
  <span aria-hidden className={`flex h-9 w-15 shrink-0 items-stretch overflow-hidden rounded-md border-2 bg-white ${apagada ? "border-muted-foreground/50 opacity-70 grayscale" : "border-marinho"}`}>
    <span className="flex w-3 flex-col items-center justify-between bg-primary py-1"><span className="size-1.5 rounded-full border border-dotted border-sol" /><span className="text-[0.5rem] leading-none font-bold text-white">P</span></span>
    <span className="flex flex-1 items-center justify-center font-heading leading-none font-bold tracking-tight text-marinho">{texto}</span>
  </span>
);
