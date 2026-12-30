import path from "node:path";
import { Circle, Font, Path, Rect, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { Barra, Tom } from "@/types/ecra.types";
import { LUZES } from "@/lib/tons";
import type { Tema, VistaConclusao, VistaFacto, VistaQuadro } from "@/types/relatorio.types";

const fonte = (f: string) => path.join(process.cwd(), "src/servidor/fontes", f);
Font.register({ family: "Titulo", src: fonte("archivo-latin-700-normal.woff") });
Font.register({ family: "Texto", fonts: [{ src: fonte("source-sans-3-latin-400-normal.woff") }, { src: fonte("source-sans-3-latin-600-normal.woff"), fontWeight: 600 }] });
// Sem isto, a biblioteca parte as palavras com as regras do inglês.
Font.registerHyphenationCallback((p) => [p]);

/** As cores do site (globals.css), as mesmas dos emails. */
export const COR = { marinho: "#0f2747", claro: "#c6d3e6", azul: "#1a56c4", sol: "#ffc933", fundo: "#f4f6f9", texto: "#14213a", suave: "#526077", linha: "#d9e0ea", bom: "#0a8a1d", atencao: "#a86f00", mau: "#c22f30" };
export const TONS: Record<Tom, string> = { bom: COR.bom, atencao: COR.atencao, mau: COR.mau };

/** O semáforo: a luz, o fundo de um cartão e o fundo de um botão com a letra que se lê nele. */
export const SINAL: Record<Tom, { luz: string; fundo: string; cheio: string; letra: string }> = {
  bom: { luz: "#0aac23", fundo: "#e9f7eb", cheio: "#0a7d1c", letra: "#fff" }, atencao: { luz: COR.sol, fundo: "#fff6da", cheio: COR.sol, letra: COR.marinho }, mau: { luz: "#dc3c3d", fundo: "#fdeeee", cheio: "#c22f30", letra: "#fff" },
};
/** Deitado, com uma luz acesa, como em components/resultado/Semaforo.tsx. */
export const Semaforo = ({ tom, altura = 12 }: { tom: Tom; altura?: number }) => (
  <Svg viewBox="0 0 52 20" style={{ width: altura * 2.6, height: altura }}>
    <Rect x={0.5} y={0.5} width={51} height={19} rx={6} fill="#14171c" stroke="#3d434d" strokeWidth={1} />
    {LUZES.map((l, i) => <Circle key={l} cx={10 + 16 * i} cy={10} r={l === tom ? 6.5 : 5.5} fill={SINAL[l].luz} fillOpacity={l === tom ? 1 : 0.25} />)}
  </Svg>
);
/** A resposta em poucas palavras, como em components/resultado/Veredicto.tsx. */
export const Resposta = ({ tom, mensagem, letra = 13 }: { tom: Tom; mensagem: string; letra?: number }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", backgroundColor: SINAL[tom].cheio, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 }}><Semaforo tom={tom} altura={letra} /><Text style={{ color: SINAL[tom].letra, fontWeight: 600, fontSize: letra, lineHeight: 1.3 }}>{mensagem}</Text></View>
);
export const Luz = ({ tom }: { tom: Tom }) => <Svg viewBox="0 0 10 10" style={{ width: 8, height: 8 }}><Circle cx={5} cy={5} r={4.6} fill={SINAL[tom].luz} /></Svg>;

/** A cor de cada relatório. "claro" lê-se sobre o azul-marinho, "letra" sobre o branco, "forte" e "barra" pintam os gráficos. O verde e o vermelho ficam de fora: já querem dizer bom e mau. */
export interface CorTema { claro: string; letra: string; forte: string; barra: string; fundo: string }
export const TEMAS: Record<Tema, CorTema> = {
  comprar: { claro: "#9cc3ff", letra: "#1a56c4", forte: "#1a56c4", barra: "#a9cbf2", fundo: "#eef4fd" },
  vender: { claro: "#ffc933", letra: "#8a5a00", forte: "#c98500", barra: "#f4d995", fundo: "#fdf6e3" },
  comparar: { claro: "#6fd9cb", letra: "#00695c", forte: "#00897b", barra: "#a3dcd4", fundo: "#e8f6f4" },
  calculadora: { claro: "#c9b4ff", letra: "#5f3bb0", forte: "#7a4fd0", barra: "#d3c5f3", fundo: "#f3effc" },
  anuncio: { claro: "#b9cedb", letra: "#3c5261", forte: "#557286", barra: "#c5d6e0", fundo: "#f0f5f8" },
};
export const M = 36;
/** Em cima a margem é menor: os cartões trazem já o seu espaço. */
const TOPO = 26;
/** A largura útil da folha A4, em pontos. */
export const LARGURA = 595 - 2 * M;

export const e = StyleSheet.create({
  pagina: { fontFamily: "Texto", fontSize: 10, lineHeight: 1.4, color: COR.texto, paddingTop: TOPO, paddingHorizontal: M, paddingBottom: 54 },
  topo: { marginTop: -TOPO, marginHorizontal: -M, marginBottom: 14, backgroundColor: COR.marinho, color: "#fff" },
  h1: { fontFamily: "Titulo", fontSize: 22, lineHeight: 1.2 },
  h2: { fontFamily: "Titulo", fontSize: 12, lineHeight: 1.3, marginBottom: 6 },
  suave: { color: COR.suave },
  cartao: { borderWidth: 1, borderColor: COR.linha, borderRadius: 8, padding: 12 },
  heroi: { backgroundColor: COR.marinho, color: "#fff", borderRadius: 10, padding: 15 },
  valor: { fontFamily: "Titulo", fontSize: 32, lineHeight: 1.15 },
  linhas: { flexDirection: "row", gap: 12, marginTop: 12 },
  par: { flexDirection: "row", justifyContent: "space-between", gap: 10, paddingVertical: 4.5, borderTopWidth: 1, borderTopColor: COR.linha },
  forte: { fontWeight: 600 },
  nota: { fontSize: 8.5, color: COR.suave },
  rodape: { position: "absolute", top: 795, left: M, right: M, borderTopWidth: 1, borderTopColor: COR.linha, paddingTop: 6, flexDirection: "row", justifyContent: "space-between" },
  letraRodape: { fontSize: 8, color: COR.suave },
});

export const Cartao = ({ titulo, cor, legenda, children, largo }: { titulo: string; cor: CorTema; legenda?: string; children: ReactNode; largo?: boolean }) => (
  <View style={[e.cartao, largo ? { marginTop: 12 } : { flex: 1 }]} wrap={false}>
    <Text style={[e.h2, { color: cor.letra, marginBottom: legenda ? 2 : 6 }]}>{titulo}</Text>
    {legenda && <Text style={[e.nota, { marginBottom: 7 }]}>{legenda}</Text>}
    {children}
  </View>
);

export const Barras = ({ barras, cor, legenda }: { barras: Barra[]; cor: CorTema; legenda?: string }) => {
  // Os valores que trazem o número de anúncios são mais compridos, e a barra dá-lhes lugar.
  const parte = barras.some((b) => b.valor.length > 12) ? 0.44 : 0.62, coluna = Math.max(...barras.map((b) => b.rotulo.length));
  return (
    <View>
      {legenda && <Text style={[e.nota, { marginBottom: 6 }]}>{legenda}</Text>}
      {barras.map((b) => (
        <View key={b.id} style={{ flexDirection: "row", alignItems: "center", marginBottom: 2, fontSize: 8.5 }}>
          <Text style={[{ width: coluna > 11 ? 82 : coluna > 6 ? 62 : 28 }, b.destaque ? e.forte : e.suave]}>{b.rotulo}</Text>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center" }}>
            <View style={{ width: `${b.largura * parte}%`, minWidth: 1, height: 9, borderTopRightRadius: 2, borderBottomRightRadius: 2, backgroundColor: b.destaque ? cor.forte : cor.barra }} />
            <Text style={{ marginLeft: 5 }}>{b.valor}</Text>
          </View>
        </View>
      ))}
    </View>
  );
};

/** A primeira coluna é a mais larga, e as outras alinham à direita, como os números. */
export const Quadro = ({ q, cor, largo }: { q: VistaQuadro; cor: CorTema; largo?: boolean }) => {
  const coluna = (i: number) => ({ flex: i ? 1 : 1.5, textAlign: i ? "right" as const : "left" as const });
  return (
    <Cartao titulo={q.titulo} legenda={q.legenda} cor={cor} largo={largo}>
      <View style={{ flexDirection: "row", gap: 8, paddingBottom: 4, fontSize: 8.5, color: COR.suave }}>{q.cabecas.map((c, i) => <Text key={c} style={coluna(i)}>{c}</Text>)}</View>
      {q.linhas.map((l) => (
        <View key={l.celulas.join("|")} style={{ flexDirection: "row", gap: 8, paddingVertical: 4, borderTopWidth: 1, borderTopColor: COR.linha }}>
          {l.celulas.map((c, i) => <Text key={i} style={[coluna(i), i === l.celulas.length - 1 ? { fontWeight: 600, ...(l.tom && { color: TONS[l.tom] }) } : {}]}>{c}</Text>)}
        </View>
      ))}
    </Cartao>
  );
};

export const Avisos = ({ avisos }: { avisos: string[] }) => avisos.length > 0 && (
  <View style={{ marginTop: 12, borderWidth: 1, borderColor: "#fbb315", backgroundColor: "#fff8e6", borderRadius: 8, paddingVertical: 6, paddingHorizontal: 12 }} wrap={false}>{avisos.map((a) => (
    <View key={a} style={{ flexDirection: "row", gap: 7 }}>
      <Svg viewBox="0 0 20 18" style={{ width: 11, height: 10, marginTop: 2 }}><Path d="M10 1L19 17H1z" fill={COR.sol} stroke="#8a5a00" strokeWidth={1.6} strokeLinejoin="round" /><Path d="M10 6.5v5M10 13.6v1.2" stroke={COR.marinho} strokeWidth={1.8} /></Svg>
      <Text style={{ flex: 1 }}>{a}</Text>
    </View>
  ))}</View>
);

export const Factos = ({ factos, conclusao: c = null, cor }: { factos: VistaFacto[]; conclusao?: VistaConclusao | null; cor: CorTema }) => factos.length > 0 && (
  <View style={{ marginTop: 12, backgroundColor: cor.fundo, borderRadius: 8, paddingTop: 9, paddingBottom: 7, paddingHorizontal: 14 }} wrap={false}>
    <Text style={[e.h2, { color: cor.letra }]}>O que os anúncios mostram</Text>
    {c && (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 6, borderWidth: 1, borderColor: SINAL[c.tom].luz, borderRadius: 6, backgroundColor: SINAL[c.tom].fundo, paddingVertical: 4, paddingHorizontal: 9 }}>
        <Semaforo tom={c.tom} /><Text style={{ flex: 1 }}><Text style={{ fontWeight: 600 }}>{c.titulo}.</Text> {c.texto}</Text>
      </View>
    )}
    {factos.map((f) => (
      <View key={f.texto} style={{ flexDirection: "row", gap: 7, marginBottom: 2 }}>
        <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: f.tom ? SINAL[f.tom].luz : cor.forte, marginTop: 4.5 }} /><Text style={{ flex: 1 }}>{f.texto}</Text>
      </View>
    ))}
  </View>
);

/** Dois cartões por linha. Um que fique sozinho ocupa a linha toda. */
export const Pares = ({ cartoes }: { cartoes: ReactNode[] }) => {
  const ha = cartoes.filter(Boolean);
  return Array.from({ length: Math.ceil(ha.length / 2) }, (_, i) => <View key={i} style={e.linhas} wrap={false}>{ha.slice(i * 2, i * 2 + 2)}</View>);
};
