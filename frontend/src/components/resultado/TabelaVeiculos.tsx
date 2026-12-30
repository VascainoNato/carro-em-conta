import { useId } from "react";
import { Paginacao } from "@/components/base/Paginacao";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { VistaPaginas } from "@/lib/paginas";
import type { VistaTabela } from "@/types/ecra.types";

interface Props { tabela: VistaTabela; /** Null numa consulta já feita: só se guardou a primeira página. */ paginacao: VistaPaginas | null; aMudar?: boolean }

export function TabelaVeiculos({ tabela, paginacao, aMudar }: Props) {
  const inicio = useId();
  return (
    <div className="flex flex-col gap-3">
      <p id={inicio} className="scroll-mt-20 text-sm text-muted-foreground">{tabela.resumo}</p>
      <Table aria-busy={aMudar} className={`tabular-nums transition-opacity ${aMudar ? "opacity-60" : ""}`}>
        <TableHeader>
          <TableRow>
            <TableHead>Preço</TableHead><TableHead>Ano</TableHead><TableHead>Km</TableHead><TableHead>Versão</TableHead><TableHead>Combustível</TableHead>
            <TableHead>Caixa</TableHead><TableHead>Dias em anúncio</TableHead><TableHead>Fonte</TableHead><TableHead><span className="sr-only">Anúncio</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tabela.linhas.map((l) => (
            <TableRow key={l.id}>
              <TableCell><span className="font-medium">{l.preco}</span>{l.baixou && <span className="block text-xs text-muted-foreground">{l.baixou}</span>}</TableCell>
              <TableCell>{l.ano}</TableCell><TableCell>{l.km}</TableCell><TableCell>{l.versao}</TableCell><TableCell>{l.combustivel}</TableCell>
              <TableCell>{l.caixa}</TableCell><TableCell>{l.dias}</TableCell><TableCell>{l.fonte}</TableCell>
              <TableCell>{l.url && <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="text-xs text-muted-foreground underline underline-offset-4">ver anúncio</a>}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {paginacao && <Paginacao {...paginacao} nome="veículos à venda" inicio={inicio} />}
    </div>
  );
}
