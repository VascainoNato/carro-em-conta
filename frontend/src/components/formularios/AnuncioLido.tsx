import { ListaValores } from "@/components/base/ListaValores";
import type { VistaLeitura } from "@/types/anuncioColado.types";

/** O que se percebeu do anúncio, por cima dos dados que a pessoa confirma. */
export function AnuncioLido({ leitura: l }: { leitura: VistaLeitura }) {
  return (
    <div role="status" className="rounded-lg bg-secondary p-4">
      <p className="font-heading text-lg font-semibold">{l.titulo}</p>
      <p className="text-muted-foreground">{l.texto}</p>
      {l.linhas.length > 0 && <div className="mt-2"><ListaValores linhas={l.linhas} /></div>}
    </div>
  );
}
