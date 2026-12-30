import { Document, Page, renderToBuffer } from "@react-pdf/renderer";
import type { VistaPartilha } from "@/types/partilha.types";
import { CorpoAvaliacao } from "./avaliacao";
import { e, TEMAS } from "./base";
import { CorpoComparacao } from "./comparacao";
import { Rodape, Topo } from "./topo";

export { desenharProposta } from "./proposta";

export const desenharPdf = (p: VistaPartilha, autor: string | null, data: string, numero?: string): Promise<Buffer> => {
  const cor = TEMAS[p.tema];
  return renderToBuffer(
    <Document title={`${p.titulo}: ${p.carro}`} author="TabelAuto" creator="TabelAuto" producer="TabelAuto" language="pt-PT">
      <Page size="A4" style={e.pagina}>
        <Topo selo={p.selo} placa={p.selo?.toUpperCase()} titulo={p.titulo} carro={p.carro} autor={autor} data={data} numero={numero} tema={p.tema} cor={cor} carros={p.tipo === "comparacao" ? p.vista.colunas.length : 1} />
        {p.tipo === "comparacao" ? <CorpoComparacao v={p.vista} d={p.detalhe} cor={cor} /> : <CorpoAvaliacao v={p.vista} d={p.detalhe} cor={cor} />}
        <Rodape />
      </Page>
    </Document>,
  );
};
