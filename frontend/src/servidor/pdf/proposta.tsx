import { Document, Link, Page, renderToBuffer, Text, View } from "@react-pdf/renderer";
import type { VistaProposta } from "@/types/proposta.types";
import { Cartao, COR, e, TEMAS } from "./base";
import { Regua } from "./graficos";
import { Rodape, Topo } from "./topo";

/** O modelo único das propostas ao cliente. Só usa o que a API dá ao cliente. */
export const desenharProposta = (p: VistaProposta): Promise<Buffer> => {
  const cor = TEMAS[p.tema];
  return renderToBuffer(
    <Document title={`${p.titulo}: ${p.carro}`} author={p.loja} creator="TabelAuto" producer="TabelAuto" language="pt-PT">
      <Page size="A4" style={e.pagina}>
        <Topo titulo={p.titulo} carro={p.carro} autor={p.loja} data={p.feitaEm} tema={p.tema} selo="Proposta" cor={cor} carros={1} />
        <Text style={{ fontSize: 13, marginBottom: 10 }}>{p.saudacao}</Text>
        <View style={e.heroi} wrap={false}>
          <Text style={{ color: COR.claro, fontSize: 12 }}>{p.rotuloPreco}</Text>
          <Text style={[e.valor, p.regua ? { fontSize: 26 } : {}]}>{p.preco}</Text>
          <Text style={{ marginTop: 6, fontWeight: 600, color: p.expirada ? "#ffb3b3" : COR.sol }}>{p.validade}</Text>
        </View>
        {p.regua && <Cartao largo titulo="Intervalo proposto" cor={cor}><Regua r={p.regua} cor={cor} /></Cartao>}
        {p.mensagem && <Cartao largo titulo="Mensagem da loja" cor={cor}><Text>{p.mensagem}</Text></Cartao>}
        <View style={e.linhas} wrap={false}>
          <Cartao titulo="O veículo" cor={cor}>{p.dados.map((d) => <View key={d.rotulo} style={e.par}><Text style={e.suave}>{d.rotulo}</Text><Text style={e.forte}>{d.valor}</Text></View>)}</Cartao>
          <Cartao titulo="Para responder" cor={cor}>
            <Text style={e.forte}>{p.vendedor ?? p.loja}</Text>{p.vendedor && <Text style={e.suave}>{p.loja}</Text>}
            <Link src={p.responder} style={{ marginTop: 6, color: COR.azul }}>{p.contacto}</Link>
          </Cartao>
        </View>
        <Rodape nota={p.nota} />
      </Page>
    </Document>,
  );
};
