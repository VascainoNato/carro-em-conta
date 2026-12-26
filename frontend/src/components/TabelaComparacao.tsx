import type { VistaComparacao } from "@/types/ecra.types";

// No telemóvel cada medida ocupa a linha toda e os modelos ficam lado a lado por baixo.
// Os papéis (role) são explícitos porque "display: grid" os tira a uma tabela.
const LINHA = "grid gap-x-3 border-b py-3 md:table-row md:py-0";
const MEDIDA = "col-span-full row-start-1 pb-1 text-sm font-normal text-muted-foreground md:py-3 md:pr-4";
const VALOR = "row-start-2 min-w-0 text-sm tabular-nums md:py-3 md:pr-4 md:text-base";

export function TabelaComparacao({ vista }: { vista: VistaComparacao }) {
  const largura = { gridTemplateColumns: `repeat(${vista.colunas.length}, minmax(0, 1fr))` };
  return (
    <table role="table" className="block w-full text-left md:table md:table-fixed">
      <thead role="rowgroup" className="block md:table-header-group">
        <tr role="row" style={largura} className={`${LINHA} align-top`}>
          <td role="cell" className="hidden md:table-cell" />
          {vista.colunas.map((c) => (
            <th key={c.id} role="columnheader" scope="col" className="min-w-0 font-normal md:py-3 md:pr-4">
              <span className="block font-semibold">{c.nome}</span>
              <span className="text-sm text-muted-foreground">{c.detalhe}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block md:table-row-group">
        {vista.linhas.map((l) => (
          <tr key={l.rotulo} role="row" style={largura} className={`${LINHA} last:border-0`}>
            <th role="rowheader" scope="row" className={MEDIDA}>{l.rotulo}</th>
            {l.valores.map((v, i) => <td key={vista.colunas[i].id} role="cell" className={VALOR}>{v.texto}{v.selo && <span className="block text-sm font-semibold text-bom">{v.selo}</span>}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
