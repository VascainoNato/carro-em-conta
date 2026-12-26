import { ArrowRight } from "lucide-react";
import { Garagem } from "@/components/Garagem";

interface Props { marcas: { nome: string; anuncios: string; modelos: string }[]; escolher: (marca: string) => void }

export function ListaMarcas({ marcas, escolher }: Props) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {marcas.map((m) => (
        <li key={m.nome} className="entra garagem">
          <button type="button" onClick={() => escolher(m.nome)}
            className="foco group flex h-full w-full cursor-pointer flex-col rounded-xl border bg-card text-left transition duration-200 hover:border-primary hover:shadow-md">
            <Garagem nome={m.nome} />
            <span className="flex w-full flex-1 flex-col p-5">
              <span>{m.modelos}</span>
              <span className="mt-auto flex flex-wrap items-center justify-between gap-x-3 pt-4">
                <span className="flex items-center gap-2 font-medium text-primary">Avaliar um {m.nome}<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transform-none" /></span>
                <span className="text-sm text-muted-foreground tabular-nums">{m.anuncios}</span>
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
