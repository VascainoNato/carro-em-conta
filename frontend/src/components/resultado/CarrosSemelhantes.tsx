"use client";

import { ExternalLink } from "lucide-react";
import { Paginacao } from "@/components/base/Paginacao";
import { usePaginaLocal } from "@/hooks/usePaginacao";
import type { VistaAvaliacao } from "@/types/avaliacao.types";

/** Os anúncios com que se comparou o carro. A API já só manda os mais parecidos. */
export function CarrosSemelhantes({ carros }: Pick<VistaAvaliacao, "carros">) {
  const { linhas, paginacao } = usePaginaLocal("semelhantes", carros, carros[0]?.id);
  return (
    <div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {linhas.map((c) => (
          <li key={c.id} className="flex flex-col gap-1 rounded-xl border bg-card p-5">
            <p className="font-heading text-2xl font-semibold">{c.preco}</p>
            <p className="font-medium">{c.descricao}</p>
            <p className="mb-3 text-sm text-muted-foreground">{c.detalhe}</p>
            {c.url
              ? <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="foco mt-auto flex min-h-11 items-center justify-between gap-2 border-t pt-2 font-medium text-primary hover:underline">Ver no {c.fonte}<ExternalLink aria-hidden className="size-4 shrink-0" /></a>
              : <p className="mt-auto border-t pt-3 text-muted-foreground">{c.fonte}</p>}
          </li>
        ))}
      </ul>
      <Paginacao {...paginacao} nome="veículos semelhantes" inicio="semelhantes" />
    </div>
  );
}
