import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

interface Props { href: string; icone: ReactNode; titulo: string; texto: string; pontos?: string[] }

export function CartaoCaminho({ href, icone, titulo, texto, pontos }: Props) {
  return (
    <Link href={href} className={`foco group flex ${pontos ? "items-start" : "items-center"} gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary hover:bg-secondary sm:p-5`}>
      <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary group-hover:bg-card [&_svg]:size-6">{icone}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-lg font-semibold">{titulo}</span>
        <span className="block text-muted-foreground">{texto}</span>
        {pontos && (
          <span className="mt-4 flex flex-col gap-2 border-t pt-4">
            {pontos.map((p) => <span key={p} className="flex gap-2"><Check aria-hidden className="mt-1 size-4 shrink-0 text-primary" />{p}</span>)}
          </span>
        )}
      </span>
      <ArrowRight aria-hidden className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-1 motion-reduce:transform-none" />
    </Link>
  );
}
