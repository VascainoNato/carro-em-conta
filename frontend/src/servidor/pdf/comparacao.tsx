import { Text, View } from "@react-pdf/renderer";
import type { VistaComparacao } from "@/types/ecra.types";
import type { DetalheComparacao } from "@/types/relatorio.types";
import { Avisos, Barras, Cartao, COR, type CorTema, e, Factos, Quadro, Resposta } from "./base";
import { Idades } from "./graficos";
import { CARROS } from "./topo";

export function CorpoComparacao({ v, d, cor }: { v: VistaComparacao; d: DetalheComparacao; cor: CorTema }) {
  const linhas = [...v.linhas, ...d.linhas.map((l) => ({ rotulo: l.rotulo, valores: l.valores.map((texto): { texto: string; selo?: string } => ({ texto })) }))];
  return (
    <>
      <View style={e.heroi} wrap={false}>
        {v.frase && <Text style={{ fontSize: 12.5, marginBottom: 14 }}>{v.frase}</Text>}
        <View style={{ flexDirection: "row", gap: 16 }}>
          {v.colunas.map((c, i) => (
            <View key={c.id} style={{ flex: 1 }}>
              <View style={{ height: 4, width: 34, borderRadius: 2, backgroundColor: CARROS[i], marginBottom: 6 }} />
              <Text style={{ fontFamily: "Titulo", fontSize: 12 }}>{c.nome}</Text>
              <Text style={{ color: COR.claro }}>{c.detalhe}</Text>
              {c.lugar && <View style={{ marginTop: 6 }}><Resposta {...c.lugar} letra={10.5} /></View>}
              <Text style={{ fontFamily: "Titulo", fontSize: /\d/.test(c.preco) ? 21 : 13, lineHeight: 1.3, marginTop: 3 }}>{c.preco}</Text>
              <Text style={{ color: COR.claro }}>{c.anuncios}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 5 }}>{c.selos.map((s) => <Text key={s} style={{ backgroundColor: COR.sol, color: COR.marinho, fontWeight: 600, borderRadius: 4, paddingHorizontal: 6, paddingTop: 2, paddingBottom: 1 }}>{s}</Text>)}</View>
            </View>
          ))}
        </View>
        <Text style={{ marginTop: 12, color: COR.claro }}>É o preço mediano dos anúncios: metade custa menos, metade custa mais.</Text>
      </View>
      <Factos factos={v.factos} cor={cor} />
      <Avisos avisos={v.avisos} />
      {d.mesmoValor && <Quadro q={d.mesmoValor} cor={cor} largo />}
      {d.base && <Text style={[e.nota, { marginTop: 12 }]}>{d.base}</Text>}
      {linhas.length > 0 && (
        <Cartao titulo="Lado a lado" cor={cor} largo>
          <View style={{ flexDirection: "row", gap: 10, paddingBottom: 5, fontWeight: 600 }}><Text style={{ flex: 1.3 }} />{v.colunas.map((c) => <Text key={c.id} style={{ flex: 1 }}>{c.nome}</Text>)}</View>
          {linhas.map((l) => (
            <View key={l.rotulo} style={{ flexDirection: "row", gap: 10, paddingVertical: 5, borderTopWidth: 1, borderTopColor: COR.linha }}>
              <Text style={[e.suave, { flex: 1.3 }]}>{l.rotulo}</Text>
              {l.valores.map((x, i) => <View key={v.colunas[i].id} style={{ flex: 1 }}><Text>{x.texto}</Text>{x.selo && <Text style={{ color: COR.bom, fontWeight: 600, fontSize: 8.5 }}>{x.selo}</Text>}</View>)}
            </View>
          ))}
        </Cartao>
      )}
      {d.idades && <Cartao titulo={d.idades.titulo} legenda={d.idades.legenda} cor={cor} largo><Idades v={d.idades} alto={118} /></Cartao>}
      {v.graficos.length > 0 && (
        <Cartao titulo="Preço por ano" legenda="Os mesmos anos e a mesma escala em todos." cor={cor} largo>
          <View style={{ flexDirection: "row", gap: 14 }}>{v.graficos.map((g) => <View key={g.id} style={{ flex: 1 }}><Text style={[e.forte, { marginBottom: 4 }]}>{g.titulo}</Text><Barras cor={cor} barras={g.barras} /></View>)}</View>
        </Cartao>
      )}
    </>
  );
}
