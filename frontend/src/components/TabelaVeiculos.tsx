import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { VistaTabela } from "@/types/ecra.types";

interface Props { tabela: VistaTabela; mudarPagina: (pagina: number) => void }

export function TabelaVeiculos({ tabela, mudarPagina }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{tabela.resumo}</p>
      <Table className="tabular-nums">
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
      {tabela.paginas > 1 && (
        <nav aria-label="Páginas da tabela" className="flex items-center justify-between gap-3 text-sm">
          <Button variant="outline" className="h-10" disabled={tabela.pagina <= 1} onClick={() => mudarPagina(tabela.pagina - 1)}>Anterior</Button>
          <span>Página {tabela.pagina} de {tabela.paginas}</span>
          <Button variant="outline" className="h-10" disabled={tabela.pagina >= tabela.paginas} onClick={() => mudarPagina(tabela.pagina + 1)}>Seguinte</Button>
        </nav>
      )}
    </div>
  );
}
