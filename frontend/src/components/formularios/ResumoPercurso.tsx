import { Check } from "lucide-react";
import { ListaValores } from "@/components/base/ListaValores";

interface Props { percurso: string; linhas: { rotulo: string; valor: string | null }[]; recebe: string[] }

export function ResumoPercurso({ percurso, linhas, recebe }: Props) {
  return (
    <aside aria-label="Resumo" className="cartao flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold">{percurso}</h2>
        {linhas.length > 0 && <ListaValores linhas={linhas} />}
      </div>
      <div>
        <h2 className="text-lg font-semibold">No fim fica a saber</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {recebe.map((r) => <li key={r} className="flex gap-2"><Check aria-hidden className="mt-1 size-4 shrink-0 text-primary" />{r}</li>)}
        </ul>
      </div>
    </aside>
  );
}
