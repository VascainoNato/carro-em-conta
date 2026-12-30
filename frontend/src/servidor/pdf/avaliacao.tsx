import { Link, Text, View } from "@react-pdf/renderer";
import type { VistaAvaliacao } from "@/types/avaliacao.types";
import type { Tom } from "@/types/ecra.types";
import type { DetalheCarro } from "@/types/relatorio.types";
import { Avisos, Barras, Cartao, COR, type CorTema, e, Factos, Luz, Pares, Quadro, Resposta, SINAL } from "./base";
import { Cascata, Estrada, Idades, Regua } from "./graficos";

const Precos = ({ precos }: { precos: { rotulo: string; valor: string; detalhe: string; tom?: Tom; aqui?: string | null }[] }) => precos.map((p, i) => (
  <View key={p.rotulo} style={[{ paddingVertical: 6 }, p.aqui && p.tom ? { backgroundColor: SINAL[p.tom].fundo, borderRadius: 5, marginHorizontal: -7, paddingHorizontal: 7 } : i && !precos[i - 1].aqui ? { borderTopWidth: 1, borderTopColor: COR.linha } : {}]}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>{p.tom && <Luz tom={p.tom} />}<Text style={{ fontWeight: 600 }}>{p.rotulo}</Text></View>
    <Text style={{ fontFamily: "Titulo", fontSize: 15, lineHeight: 1.3 }}>{p.valor}</Text>
    <Text style={[e.suave, { fontSize: 8.5 }]}>{p.detalhe}</Text>
    {p.aqui && <Text style={{ fontWeight: 600 }}>{p.aqui}</Text>}
  </View>
));

/** Os quadros, os gráficos e as contas vão a pares, dos que respondem à pergunta para os que a explicam. */
export function CorpoAvaliacao({ v, d, cor }: { v: VistaAvaliacao; d: DetalheCarro; cor: CorTema }) {
  const { modelos, precos, anos, km } = v.graficos, { conclusao, factos, regua, base } = v.resumo;
  const [largos, estreitos] = [d.quadros.filter((q) => q.cabecas.length > 3), d.quadros.filter((q) => q.cabecas.length <= 3)];
  // O combustível e a caixa têm poucas barras: vão no mesmo cartão, que ocupa o lugar que sobra ao lado dos primeiros.
  const [pequenos, outros] = [d.grupos.filter((g) => g.barras.length < 4), d.grupos.filter((g) => g.barras.length >= 4)];
  const juntos = pequenos.length > 0 && (
    <Cartao key="grupos" titulo={pequenos.map((g, i) => (i ? g.titulo.replace("Preço mediano por ", "") : g.titulo)).join(" e ")} legenda={pequenos[0].legenda} cor={cor}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6 }}>{pequenos.map((g) => <View key={g.titulo} style={{ flexGrow: 1, flexBasis: 200 }}><Barras barras={g.barras} cor={cor} /></View>)}</View>
    </Cartao>
  );
  const primeiros = [
    v.anuncio && v.anuncio.linhas.length > 0 && <Cartao key="anuncio" titulo="Este anúncio" cor={cor}>{v.anuncio.linhas.map((c) => <View key={c.rotulo} style={e.par}><Text>{c.rotulo}</Text><Text>{c.valor}</Text></View>)}</Cartao>,
    !d.cascata && v.contas.length > 0 && <Cartao key="contas" titulo="As contas" cor={cor}>{v.contas.map((c) => <View key={c.rotulo} style={[e.par, c.resultado ? e.forte : {}]}><Text>{c.rotulo}</Text><Text>{c.valor}</Text></View>)}{v.lucro && <Text style={[e.nota, { marginTop: 6 }]}>{v.lucro}</Text>}</Cartao>,
    d.cenarios && <Quadro key="cenarios" q={d.cenarios} cor={cor} />,
    v.venda.length > 0 && <Cartao key="venda" titulo="Quanto pode receber" cor={cor}><Precos precos={v.venda} /></Cartao>,
    ...estreitos.map((q) => <Quadro key={q.titulo} q={q} cor={cor} />),
    d.pesos && <Cartao key="pesos" titulo={d.pesos.titulo} legenda={d.pesos.legenda} cor={cor}><View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>{d.pesos.valores.map((x) => <View key={x.rotulo} style={{ flex: 1 }}><Text style={{ fontFamily: "Titulo", fontSize: 18, lineHeight: 1.3 }}>{x.valor}</Text><Text style={e.suave}>{x.rotulo}</Text></View>)}</View></Cartao>,
  ].filter(Boolean), sobra = primeiros.length % 2 === 1;
  const barras = [modelos, precos, anos, km, ...outros].filter((g) => !!g).map((g) => <Cartao key={g.titulo} titulo={g.titulo} cor={cor}><Barras {...g} legenda={g.legenda?.replace(/ Em destaque.*$/, "")} cor={cor} /></Cartao>);
  // Com as contas do negócio, a estrada já não cabe na segunda página: um par de gráficos ocupa esse lugar.
  const antes = d.cascata ? 2 : 0;
  return (
    <>
      <View style={{ flexDirection: "row", gap: 14 }} wrap={false}>
        <View style={[e.heroi, { flex: 3 }]}>
          <Text style={{ fontSize: 12 }}>{v.rotulo}</Text>
          <Text style={[e.valor, /\d/.test(v.valor) ? {} : { fontSize: 18 }]}>{v.valor}</Text>
          {v.veredicto && <View style={{ marginTop: 8 }}><Resposta tom={v.veredicto.tom} mensagem={v.veredicto.mensagem} /></View>}
          {/* Com as contas, o preço pedido e o de mercado já estão ao lado e por baixo. */}
          {v.veredicto && !d.cascata && <Text style={{ marginTop: 7 }}>{v.veredicto.explicacao}</Text>}
          {v.ganho && <Text style={{ marginTop: 7, fontSize: 11 }}>{v.ganho.rotulo}: <Text style={{ color: COR.sol, fontWeight: 600 }}>{v.ganho.valor}</Text></Text>}
          {v.pretendido && <Text style={{ marginTop: 7 }}>{v.pretendido}</Text>}
          {v.nota && <Text style={{ marginTop: 7 }}>{v.nota}</Text>}
          <Text style={{ marginTop: "auto", paddingTop: 9, color: COR.claro }}>{v.comparacao}{base && ` Base da comparação: ${base.nivel.toLowerCase()}.`}</Text>
          {base && <Text style={{ marginTop: 4, fontSize: 8.5, color: COR.claro }}>{base.nivel}: {base.explicacao.charAt(0).toLowerCase() + base.explicacao.slice(1)} {base.texto}</Text>}
        </View>
        {v.precos.length > 0 && <View style={[e.cartao, { flex: 2, paddingBottom: 6 }]}><Text style={[e.h2, { marginBottom: 2, color: cor.letra }]}>Preços no mercado</Text><Precos precos={v.precos} /></View>}
      </View>
      <Factos conclusao={conclusao} factos={factos} cor={cor} />
      <Avisos avisos={v.avisos} />
      {regua && <Cartao titulo="Posição do preço" cor={cor} largo><Regua r={regua} cor={cor} /></Cartao>}
      {d.evolucao && <Cartao titulo={d.evolucao.titulo} legenda={d.evolucao.legenda} cor={cor} largo><Idades v={d.evolucao} alto={110} /></Cartao>}
      {d.cascata && <Cartao titulo={d.cascata.titulo} cor={cor} largo><Cascata v={d.cascata} cor={cor} /></Cartao>}
      <Pares cartoes={[...primeiros, sobra && juntos]} />
      <Pares cartoes={barras.slice(0, antes)} />
      {d.estrada && <Cartao titulo={d.estrada.titulo} legenda={d.estrada.legenda} cor={cor} largo><Estrada v={d.estrada} cor={cor} /></Cartao>}
      {largos.map((q) => <Quadro key={q.titulo} q={q} cor={cor} largo />)}
      <Pares cartoes={[...barras.slice(antes), !sobra && juntos]} />
      {v.carros.length > 0 && (
        <View style={{ marginTop: 18 }}>
          <Text style={[e.h2, { color: cor.letra }]} minPresenceAhead={150}>{v.tituloCarros}</Text>
          {Array.from({ length: Math.ceil(v.carros.length / 2) }, (_, i) => v.carros.slice(i * 2, i * 2 + 2)).map((dois, i) => (
            <View key={dois[0].id} style={{ flexDirection: "row", gap: 22 }} wrap={false} minPresenceAhead={i < 2 ? 45 : 0}>
              {dois.map((c) => (
                <View key={c.id} style={[e.par, { flex: 1, paddingVertical: 2.5 }]}>
                  <Text style={{ width: 58, fontFamily: "Titulo", fontSize: 11 }}>{c.preco}</Text>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={e.forte}>{c.descricao}</Text>{c.url ? <Link src={c.url} style={{ color: COR.azul, textDecoration: "none", fontWeight: 600, fontSize: 9 }}>Ver no {c.fonte}</Link> : <Text style={e.suave}>{c.fonte}</Text>}</View>
                    {c.detalhe !== "" && <Text style={[e.suave, { fontSize: 8.5 }]}>{c.detalhe}</Text>}
                  </View>
                </View>
              ))}
              {dois.length < 2 && <View style={{ flex: 1 }} />}
            </View>
          ))}
        </View>
      )}
    </>
  );
}
