import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props {
  rotulo: string; botao: string; texto: string; aPesquisar: boolean; mensagem: string | null; desativado?: boolean;
  sugestoes: { id: string; nome: string; detalhe: string }[];
  escrever: (texto: string) => void; enviar: () => void; escolher: (id: string) => void;
}

export function CampoPesquisa({ rotulo, botao, texto, aPesquisar, mensagem, desativado, sugestoes, escrever, enviar, escolher }: Props) {
  // O Next mantém escondidas as páginas anteriores: um id fixo ficaria repetido.
  const id = useId();
  return (
    <form role="search" className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
      <Label htmlFor={id} className="text-base">{rotulo}</Label>
      <div className="relative flex gap-2">
        <Input id={id} type="search" autoComplete="off" placeholder="clio 2020 diesel" className="h-12 text-base" maxLength={100}
          value={texto} disabled={desativado} onChange={(e) => escrever(e.target.value)} />
        <Button type="submit" className="h-12 px-6 text-base" disabled={desativado || aPesquisar}>{botao}</Button>
        {sugestoes.length > 0 && (
          <ul aria-label="Sugestões" className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border bg-popover shadow-md">
            {sugestoes.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => escolher(s.id)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none">
                  <span>{s.nome}</span>
                  <span className="text-sm text-muted-foreground">{s.detalhe}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p role="status" className="text-sm empty:hidden">{mensagem}</p>
    </form>
  );
}
