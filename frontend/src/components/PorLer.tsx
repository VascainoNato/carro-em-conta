/** Quantas mensagens faltam ler, ao lado do nome no menu. */
export const PorLer = ({ n = 0, canto }: { n?: number; /** No menu estreito, fica no canto do ícone. */ canto?: boolean }) => n > 0 && (
  <span className={`ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-sm font-semibold text-primary-foreground tabular-nums ${canto ? "max-xl:absolute max-xl:top-1 max-xl:right-1" : ""}`}>{n > 99 ? "99+" : n}<span className="sr-only"> por ler</span></span>
);
