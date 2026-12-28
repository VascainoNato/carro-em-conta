import { cn } from "cn";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** No lugar das páginas da conta, enquanto não se sabe se há sessão ou quando não há. */
export function SemSessao({ aCarregar, espera, titulo }: { aCarregar: boolean; espera: string; titulo: string }) {
  return (
    <section className="contentor flex min-h-[50svh] flex-col items-start justify-center gap-4">
      {aCarregar ? <p role="status" className="sobre-estrada text-lg text-muted-foreground">{espera}</p> : (
        <>
          <h1 className="sobre-estrada text-3xl font-bold tracking-tight">{titulo}</h1>
          <Link href="/entrar" className={cn(buttonVariants(), "h-13 px-6 text-lg")}>Iniciar sessão</Link>
        </>
      )}
    </section>
  );
}
