import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { estiloFerramenta } from "@/lib/cores";
import type { TipoConsulta } from "@/types/consulta.types";

interface Props { href: string; icone: ReactNode; /** Dá ao ícone a cor da ferramenta para onde leva. */ ferramenta?: TipoConsulta; titulo: string; texto: string; pontos?: string[] }

export function CartaoCaminho({ href, icone, ferramenta, titulo, texto, pontos }: Props) {
  return (
    <Link href={href} className={`foco group flex ${pontos ? "items-start" : "items-center"} gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary hover:bg-secondary sm:p-5`}>
      <span aria-hidden style={ferramenta && estiloFerramenta(ferramenta)} className={`flex size-12 shrink-0 items-center justify-center rounded-lg [&_svg]:size-7 ${ferramenta ? "border border-(--f-destaque)/35 bg-(--f-fundo) text-(--f-texto)" : "bg-secondary text-primary group-hover:bg-card"}`}>{icone}</span>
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
