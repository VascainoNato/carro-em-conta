import path from "node:path";
import { Document, Font, Link, Page, renderToBuffer, StyleSheet, Svg, Path, Circle, Line, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { formatarData } from "@/lib/formatar";
import type { VistaAvaliacao } from "@/types/avaliacao.types";
import type { Barra, Tom, VistaComparacao } from "@/types/ecra.types";
import type { VistaPartilha } from "@/types/partilha.types";

const fonte = (f: string) => path.join(process.cwd(), "src/servidor/fontes", f);
Font.register({ family: "Titulo", src: fonte("archivo-latin-700-normal.woff") });
Font.register({ family: "Texto", fonts: [{ src: fonte("source-sans-3-latin-400-normal.woff") }, { src: fonte("source-sans-3-latin-600-normal.woff"), fontWeight: 600 }] });
// Sem isto, a biblioteca parte as palavras com as regras do inglês.
Font.registerHyphenationCallback((p) => [p]);

/** As cores do site (globals.css), as mesmas dos emails. */
const COR = { marinho: "#0f2747", claro: "#c6d3e6", azul: "#1a56c4", sol: "#ffc933", fundo: "#f4f6f9", texto: "#14213a", suave: "#526077", linha: "#d9e0ea", barra: "#a9cbf2", forte: "#237bdc", bom: "#0a8a1d", atencao: "#a86f00", mau: "#c22f30" };
const TONS: Record<Tom, string> = { bom: COR.bom, atencao: COR.atencao, mau: COR.mau };
const CARROS = [COR.sol, "#3f7be8", "#e3e9f2"];
const M = 36;

const e = StyleSheet.create({
  pagina: { fontFamily: "Texto", fontSize: 10, lineHeight: 1.4, color: COR.texto, paddingTop: M, paddingHorizontal: M, paddingBottom: 58 },
  topo: { marginTop: -M, marginHorizontal: -M, marginBottom: 16, backgroundColor: COR.marinho, color: "#fff" },
  h1: { fontFamily: "Titulo", fontSize: 22, lineHeight: 1.2 },
  h2: { fontFamily: "Titulo", fontSize: 12, lineHeight: 1.3, marginBottom: 6 },
  suave: { color: COR.suave },
  cartao: { borderWidth: 1, borderColor: COR.linha, borderRadius: 8, padding: 14 },
  heroi: { backgroundColor: COR.marinho, color: "#fff", borderRadius: 10, padding: 18 },
  valor: { fontFamily: "Titulo", fontSize: 32, lineHeight: 1.15 },
  linhas: { flexDirection: "row", gap: 14, marginTop: 14 },
  par: { flexDirection: "row", justifyContent: "space-between", gap: 10, paddingVertical: 4.5, borderTopWidth: 1, borderTopColor: COR.linha },
  forte: { fontWeight: 600 },
  rodape: { position: "absolute", top: 795, left: M, right: M, borderTopWidth: 1, borderTopColor: COR.linha, paddingTop: 6, flexDirection: "row", justifyContent: "space-between" },
  letraRodape: { fontSize: 8, color: COR.suave },
});

const ESTRELAS = Array.from({ length: 12 }, (_, i) => ({ x: 50 + 38 * Math.sin((i * Math.PI) / 6), y: 50 - 38 * Math.cos((i * Math.PI) / 6) }));
/** As letras têm relevo, como em components/Placa.tsx. A cor vem por último, por cima da luz e da sombra. */
const RELEVO = [["#fff", "#fff", -0.019], ["#94a3b8", "#94a3b8", 0.022], [COR.marinho, COR.azul, 0]] as const;
const Matricula = ({ tamanho: t = 15 }: { tamanho?: number }) => (
  <View style={{ flexDirection: "row", width: t * 7.36, height: t * 1.66, borderRadius: 4, backgroundColor: "#f0f3f8", overflow: "hidden", alignSelf: "flex-start" }}>
    <View style={{ width: t * 1.25, backgroundColor: COR.azul, alignItems: "center", justifyContent: "space-between", paddingVertical: t * 0.17 }}>
      <Svg viewBox="0 0 100 100" style={{ width: t * 0.56, height: t * 0.56 }}>{ESTRELAS.map((s, i) => <Circle key={i} cx={s.x} cy={s.y} r={6} fill={COR.sol} />)}</Svg>
      <Text style={{ fontFamily: "Titulo", fontSize: t * 0.47, lineHeight: 1, color: "#fff" }}>P</Text>
    </View>
    {RELEVO.map(([tabel, auto, d]) => (
      <Text key={tabel} hyphenationCallback={(p) => [p]} style={{ position: "absolute", width: t * 6, left: t * (1.75 + d), top: t * (0.26 + d), fontFamily: "Titulo", fontSize: t, lineHeight: 1.2, letterSpacing: t * 0.03, color: tabel }}>Tabel<Text style={{ color: auto }}>Auto</Text></Text>
    ))}
  </View>
);

/** O carro do site (components/Carro.tsx), com rodas mais simples. */
const Carro = ({ cor, largura }: { cor: string; largura: number }) => (
  <Svg viewBox="0 0 240 92" style={{ width: largura, height: (largura * 92) / 240 }}>
    <Path fill={cor} d="M9 62C7 50 9 42 17 38l17-3C44 19 57 9 80 8h42c21 1 35 12 49 27l35 6c17 3 25 9 26 20v6q0 5-6 5H15q-6 0-6-10z" />
    <Path fill="#0a1c38" d="M47 35c7-11 17-18 34-19h20v19zM108 16h14c14 1 24 8 35 19h-49z" />
    <Path fill="none" stroke="#0f2747" strokeOpacity={0.35} strokeWidth={1.5} d="M104 16v52M30 48h180" />
    <Path fill="#fff" d="M214 45c8 1 13 4 15 9h-13z" /><Path fill="#dc3c3d" d="M11 44h7v10h-9z" />
    {[55, 188].map((x) => [<Circle key={x} cx={x} cy={70} r={20} fill="#0a1322" />, <Circle key={`${x}a`} cx={x} cy={70} r={12} fill="#dfe7f2" />, <Circle key={`${x}b`} cx={x} cy={70} r={3.5} fill={cor} />])}
  </Svg>
);

function Topo({ titulo, carro, autor, data, numero, cores }: { numero?: string; titulo: string; carro: string; autor: string | null; data: string; cores: string[] }) {
  return (
    <View style={e.topo}>
      <View style={{ paddingHorizontal: M, paddingTop: 26, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        <Matricula />
        <View style={{ alignItems: "flex-end", color: COR.claro }}>
          <Text>{formatarData(data.slice(0, 10))}</Text>
          {numero && <Text>Consulta n.º <Text style={{ color: "#fff", fontWeight: 600 }}>{numero}</Text></Text>}
          {autor && <Text>Preparado por <Text style={{ color: "#fff", fontWeight: 600 }}>{autor}</Text></Text>}
        </View>
      </View>
      <View style={{ paddingHorizontal: M, paddingTop: 20, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
        <View style={{ flex: 1, paddingBottom: 14 }}>
          <Text style={e.h1}>{titulo}</Text>
          <Text style={{ color: COR.claro, fontSize: 12, marginTop: 3 }}>{carro}</Text>
        </View>
        <View style={{ flexDirection: "row", gap: 6, alignItems: "flex-end" }}>{cores.map((c) => <Carro key={c} cor={c} largura={cores.length > 1 ? 74 : 124} />)}</View>
      </View>
      <View style={{ borderTopWidth: 1.5, borderTopColor: COR.claro, height: 16 }}>
        <Svg viewBox="0 0 595 14" style={{ width: 595, height: 14 }}><Line x1={0} y1={7} x2={595} y2={7} stroke={COR.sol} strokeWidth={1.8} strokeDasharray="16 12" /></Svg>
      </View>
    </View>
  );
}

/** Com "bottom", a biblioteca perde o rodapé quando há textos calculados: a posição conta-se a partir do topo da folha A4. */
const Rodape = () => (
  <View style={e.rodape} fixed>
    <Text style={[e.letraRodape, { width: 430 }]}>O TabelAuto compara preços de anúncios e não faz recomendações. Não são preços de venda. As contas são estimativas e não substituem uma inspeção nem aconselhamento fiscal.</Text>
    <Text style={[e.letraRodape, { width: 80, textAlign: "right" }]} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
  </View>
);

const Cartao = ({ titulo, children, largo }: { titulo: string; children: ReactNode; largo?: boolean }) => <View style={[e.cartao, largo ? { marginTop: 14 } : { flex: 1 }]} wrap={false}><Text style={e.h2}>{titulo}</Text>{children}</View>;

const Barras = ({ barras, legenda }: { barras: Barra[]; legenda?: string }) => (
  <View>
    {legenda && <Text style={[e.suave, { fontSize: 8.5, marginBottom: 6 }]}>{legenda}</Text>}
    {barras.map((b) => (
      <View key={b.id} style={{ flexDirection: "row", alignItems: "center", marginBottom: 3, fontSize: 8.5 }}>
        <Text style={[{ width: b.rotulo.length > 6 ? 82 : 28 }, b.destaque ? e.forte : e.suave]}>{b.rotulo}</Text>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center" }}>
          <View style={{ width: `${b.largura * 0.62}%`, minWidth: 1, height: 9, borderTopRightRadius: 2, borderBottomRightRadius: 2, backgroundColor: b.destaque ? COR.forte : COR.barra }} />
          <Text style={{ marginLeft: 5 }}>{b.valor}</Text>
        </View>
      </View>
    ))}
  </View>
);

const Avisos = ({ avisos }: { avisos: string[] }) => avisos.length > 0 && (
  <View style={{ marginTop: 14, borderWidth: 1, borderColor: "#fbb315", backgroundColor: "#fff8e6", borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12 }} wrap={false}>{avisos.map((a) => <Text key={a}>{a}</Text>)}</View>
);

const Precos = ({ precos }: { precos: { rotulo: string; valor: string; detalhe: string; destaque?: boolean }[] }) => precos.map((p, i) => (
  <View key={p.rotulo} style={[{ paddingVertical: 6 }, i ? { borderTopWidth: 1, borderTopColor: COR.linha } : {}]}>
    <Text style={p.destaque ? { color: COR.azul, fontWeight: 600 } : {}}>{p.rotulo}</Text>
    <Text style={{ fontFamily: "Titulo", fontSize: 15, lineHeight: 1.3 }}>{p.valor}</Text>
    <Text style={[e.suave, { fontSize: 8.5 }]}>{p.detalhe}</Text>
  </View>
));

/** Dois cartões por linha. Um que fique sozinho ocupa a linha toda. */
const Pares = ({ cartoes }: { cartoes: (ReactNode | false)[] }) => {
  const ha = cartoes.filter(Boolean);
  return Array.from({ length: Math.ceil(ha.length / 2) }, (_, i) => <View key={i} style={e.linhas} wrap={false}>{ha.slice(i * 2, i * 2 + 2)}</View>);
};

function CorpoAvaliacao({ v }: { v: VistaAvaliacao }) {
  const { precos, anos, km } = v.graficos;
  return (
    <>
      <View style={{ flexDirection: "row", gap: 14 }} wrap={false}>
        <View style={[e.heroi, { flex: 3 }]}>
          <Text style={{ fontSize: 12 }}>{v.rotulo}</Text>
          <Text style={[e.valor, /\d/.test(v.valor) ? {} : { fontSize: 18 }]}>{v.valor}</Text>
          {v.veredicto && <Text style={{ alignSelf: "flex-start", marginTop: 9, backgroundColor: "#fff", color: TONS[v.veredicto.tom], fontWeight: 600, fontSize: 11, borderRadius: 5, paddingHorizontal: 9, paddingTop: 4, paddingBottom: 3 }}>{v.veredicto.mensagem}</Text>}
          {v.veredicto && <Text style={{ marginTop: 7 }}>{v.veredicto.explicacao}</Text>}
          {v.ganho && <Text style={{ marginTop: 7, fontSize: 11 }}>{v.ganho.rotulo}: <Text style={{ color: COR.sol, fontWeight: 600 }}>{v.ganho.valor}</Text></Text>}
          {v.nota && <Text style={{ marginTop: 7 }}>{v.nota}</Text>}
          <Text style={{ marginTop: "auto", paddingTop: 9, color: COR.claro }}>{v.comparacao}</Text>
        </View>
        {v.precos.length > 0 && <View style={[e.cartao, { flex: 2, paddingBottom: 6 }]}><Text style={[e.h2, { marginBottom: 2 }]}>Preços no mercado</Text><Precos precos={v.precos} /></View>}
      </View>
      <Avisos avisos={v.avisos} />
      <Pares cartoes={[
        v.contas.length > 0 && <Cartao key="contas" titulo="As contas">{v.contas.map((c) => <View key={c.rotulo} style={[e.par, c.resultado ? e.forte : {}]}><Text>{c.rotulo}</Text><Text>{c.valor}</Text></View>)}{v.lucro && <Text style={[e.suave, { marginTop: 6, fontSize: 8.5 }]}>{v.lucro}</Text>}</Cartao>,
        v.venda.length > 0 && <Cartao key="venda" titulo="Quanto pode receber"><Precos precos={v.venda} /></Cartao>,
        precos && <Cartao key="precos" titulo={precos.titulo}><Barras {...precos} /></Cartao>,
        anos && <Cartao key="anos" titulo={anos.titulo}><Barras {...anos} /></Cartao>,
        km && <Cartao key="km" titulo={km.titulo}><Barras {...km} /></Cartao>,
      ]} />
      {v.carros.length > 0 && (
        <View style={{ marginTop: 18 }}>
          <Text style={e.h2} minPresenceAhead={60}>Os carros mais semelhantes à venda</Text>
          {v.carros.map((c) => (
            <View key={c.id} style={[e.par, { alignItems: "center" }]} wrap={false}>
              <Text style={{ width: 66, fontFamily: "Titulo", fontSize: 11 }}>{c.preco}</Text>
              <View style={{ flex: 1 }}><Text style={e.forte}>{c.descricao}</Text>{c.detalhe !== "" && <Text style={[e.suave, { fontSize: 8.5 }]}>{c.detalhe}</Text>}</View>
              {c.url ? <Link src={c.url} style={{ color: COR.azul, textDecoration: "none", fontWeight: 600 }}>Ver no {c.fonte}</Link> : <Text style={e.suave}>{c.fonte}</Text>}
            </View>
          ))}
        </View>
      )}
    </>
  );
}

function CorpoComparacao({ v }: { v: VistaComparacao }) {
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
              <Text style={{ fontFamily: "Titulo", fontSize: /\d/.test(c.preco) ? 21 : 13, lineHeight: 1.3, marginTop: 3 }}>{c.preco}</Text>
              <Text style={{ color: COR.claro }}>{c.anuncios}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 5 }}>{c.selos.map((s) => <Text key={s} style={{ backgroundColor: COR.sol, color: COR.marinho, fontWeight: 600, borderRadius: 4, paddingHorizontal: 6, paddingTop: 2, paddingBottom: 1 }}>{s}</Text>)}</View>
            </View>
          ))}
        </View>
        <Text style={{ marginTop: 12, color: COR.claro }}>É o preço mediano dos anúncios: metade custa menos, metade custa mais.</Text>
      </View>
      <Avisos avisos={v.avisos} />
      {v.linhas.length > 0 && (
        <Cartao titulo="Lado a lado" largo>
          <View style={{ flexDirection: "row", gap: 10, paddingBottom: 5, fontWeight: 600 }}><Text style={{ flex: 1.3 }} />{v.colunas.map((c) => <Text key={c.id} style={{ flex: 1 }}>{c.nome}</Text>)}</View>
          {v.linhas.map((l) => (
            <View key={l.rotulo} style={{ flexDirection: "row", gap: 10, paddingVertical: 5, borderTopWidth: 1, borderTopColor: COR.linha }}>
              <Text style={[e.suave, { flex: 1.3 }]}>{l.rotulo}</Text>
              {l.valores.map((x, i) => <View key={v.colunas[i].id} style={{ flex: 1 }}><Text>{x.texto}</Text>{x.selo && <Text style={{ color: COR.bom, fontWeight: 600, fontSize: 8.5 }}>{x.selo}</Text>}</View>)}
            </View>
          ))}
        </Cartao>
      )}
      {v.graficos.length > 0 && (
        <Cartao titulo="Preço por ano" largo>
          <Text style={[e.suave, { marginBottom: 8 }]}>Os mesmos anos e a mesma escala em todos.</Text>
          <View style={{ flexDirection: "row", gap: 14 }}>{v.graficos.map((g) => <View key={g.id} style={{ flex: 1 }}><Text style={[e.forte, { marginBottom: 4 }]}>{g.titulo}</Text><Barras barras={g.barras} /></View>)}</View>
        </Cartao>
      )}
    </>
  );
}

export const desenharPdf = (p: VistaPartilha, autor: string | null, data: string, numero?: string): Promise<Buffer> => renderToBuffer(
  <Document title={`${p.titulo}: ${p.carro}`} author="TabelAuto" creator="TabelAuto" producer="TabelAuto" language="pt-PT">
    <Page size="A4" style={e.pagina}>
      <Topo titulo={p.titulo} carro={p.carro} autor={autor} data={data} numero={numero} cores={p.tipo === "comparacao" ? CARROS.slice(0, p.vista.colunas.length) : [COR.sol]} />
      {p.tipo === "comparacao" ? <CorpoComparacao v={p.vista} /> : <CorpoAvaliacao v={p.vista} />}
      <Rodape />
    </Page>
  </Document>,
);
