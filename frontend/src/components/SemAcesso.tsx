import { Lock } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** Para quem escreve o endereço de uma página que a sua função não tem. */
export function SemAcesso({ texto }: { texto: string }) {
  return (
    <section className="contentor flex min-h-[50svh] flex-col items-start justify-center gap-4">
      <span aria-hidden className="flex size-14 items-center justify-center rounded-lg bg-secondary text-primary"><Lock className="size-7" /></span>
      <h1 className="text-3xl font-bold tracking-tight">Não tem acesso a esta página</h1>
      <p className="text-lg text-muted-foreground">{texto}</p>
      <Link href="/painel" className={cn(buttonVariants(), "h-12 px-5 text-base")}>Voltar ao painel</Link>
    </section>
  );
}
