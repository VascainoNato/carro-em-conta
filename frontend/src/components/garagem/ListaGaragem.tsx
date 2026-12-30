import { CalendarClock, Eye, PenLine, Trash2 } from "lucide-react";
import { Acoes, type Acao } from "@/components/base/Acoes";
import { ACOES, CABECA, CABECALHO, CORPO, LINHA, PRIMEIRA, TABELA } from "@/components/base/estilosTabela";
import { Carro } from "@/components/cenas/Carro";
import { MudancaPreco } from "@/components/garagem/PrecoGaragem";
import { abrirCarro } from "@/hooks/useGaragem";
import { abrirJanelaGaragem } from "@/stores/garagem.store";
import type { Tom } from "@/types/ecra.types";
import type { VistaViatura } from "@/types/garagem.types";

const PLACAS: Record<Tom, string> = { bom: "bg-bom-forte text-white", atencao: "bg-sol text-marinho", mau: "bg-white text-destructive ring-2 ring-mau ring-inset" };

const acoesDe = (id: string, podeMudar: boolean): Acao[] => [
  { nome: "Ver o veículo", icone: <Eye aria-hidden />, fazer: () => abrirCarro(id) },
  ...(podeMudar ? [
    { nome: "Alterar", icone: <PenLine aria-hidden />, fazer: () => abrirJanelaGaragem({ tipo: "carro", id }) },
    { nome: "Lembretes", icone: <CalendarClock aria-hidden />, fazer: () => abrirJanelaGaragem({ tipo: "lembretes", id }) },
    { nome: "Remover da garagem", icone: <Trash2 aria-hidden />, fazer: () => abrirJanelaGaragem({ tipo: "tirar", id }), perigo: true },
  ] : []),
];

/** Os carros da garagem, na mesma lista dos colaboradores. Toda a linha abre o carro; o resto está nos três pontos. */
export function ListaGaragem({ carros, daLoja, podeMudar, aMudar }: { carros: VistaViatura[]; daLoja: boolean; podeMudar: boolean; aMudar: boolean }) {
  return (
    <div aria-busy={aMudar} className={`overflow-hidden rounded-xl border bg-card transition-opacity ${aMudar ? "opacity-60" : ""}`}>
      <table className={TABELA}>
        <caption className="sr-only">Veículos da garagem</caption>
        <thead className={CABECALHO}>
          <tr><th scope="col" className={CABECA}>Veículo</th>{daLoja && <th scope="col" className={CABECA}>No stand</th>}<th scope="col" className={`${CABECA} max-lg:hidden`}>Evolução</th><th scope="col" className={`${CABECA} text-right`}>Preço de mercado</th><th scope="col" className="w-14"><span className="sr-only">Ações</span></th></tr>
        </thead>
        <tbody className={CORPO}>
          {carros.map((c) => (
            // O nome é um botão, para o teclado. Os três pontos e o menu deles, que o React também conta como dentro da linha, ficam de fora.
            <tr key={c.id} className={`cursor-pointer ${LINHA}`} onClick={(e) => { const alvo = e.target as Element; if (e.currentTarget.contains(alvo) && !alvo.closest("button")) abrirCarro(c.id); }}>
              <th scope="row" className={PRIMEIRA}>
                <span className="flex items-center gap-4 max-md:gap-3">
                  <span aria-hidden className="flex h-11 w-18 shrink-0 items-center rounded-md bg-marinho px-1.5"><Carro /></span>
                  <span className="min-w-0"><button type="button" onClick={() => abrirCarro(c.id)} className="foco block cursor-pointer rounded-sm text-left text-lg leading-snug font-semibold wrap-anywhere">{c.titulo}</button><span className="block text-sm text-muted-foreground wrap-anywhere">{c.detalhe}</span></span>
                </span>
              </th>
              {daLoja && <td className="md:px-3 max-md:col-start-1 max-md:row-start-3 max-md:mt-2">{c.parado && <span className={`inline-block rounded-md px-2 py-0.5 text-sm font-semibold tabular-nums ${PLACAS[c.parado.tom]}`}>{c.parado.texto}</span>}</td>}
              <td className="px-3 max-lg:hidden">{c.mudanca ? <MudancaPreco mudanca={c.mudanca} /> : <span className="text-sm text-muted-foreground">Ainda sem evolução</span>}</td>
              <td className="md:px-3 md:text-right max-md:col-start-1 max-md:row-start-2 max-md:mt-2">
                <span className="text-sm text-muted-foreground md:hidden">Preço de mercado </span>
                <strong className={`font-heading font-bold tracking-tight tabular-nums ${c.preco ? "text-xl" : "text-base text-muted-foreground"}`}>{c.preco ?? "Ainda sem preço"}</strong>
                {c.mudanca && <span className="block lg:hidden"><MudancaPreco mudanca={c.mudanca} /></span>}
              </td>
              <td className={ACOES}><Acoes nome={c.titulo} acoes={acoesDe(c.id, podeMudar)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
