import { Circle, Line, Path, Svg, Text, View } from "@react-pdf/renderer";
import { formatarData } from "@/lib/formatar";
import type { Tema } from "@/types/relatorio.types";
import { COR, type CorTema, e, M } from "./base";

const ESTRELAS = Array.from({ length: 12 }, (_, i) => ({ x: 50 + 38 * Math.sin((i * Math.PI) / 6), y: 50 - 38 * Math.cos((i * Math.PI) / 6) }));
/** As letras têm relevo, como em components/base/Placa.tsx. A cor vem por último, por cima da luz e da sombra. */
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

/** O carro do site (components/cenas/Carro.tsx), com rodas mais simples. */
export const Carro = ({ cor, largura }: { cor: string; largura: number }) => (
  <Svg viewBox="0 0 240 92" style={{ width: largura, height: (largura * 92) / 240 }}>
    <Path fill={cor} d="M9 62C7 50 9 42 17 38l17-3C44 19 57 9 80 8h42c21 1 35 12 49 27l35 6c17 3 25 9 26 20v6q0 5-6 5H15q-6 0-6-10z" />
    <Path fill="#0a1c38" d="M47 35c7-11 17-18 34-19h20v19zM108 16h14c14 1 24 8 35 19h-49z" />
    <Path fill="none" stroke="#0f2747" strokeOpacity={0.35} strokeWidth={1.5} d="M104 16v52M30 48h180" />
    <Path fill="#fff" d="M214 45c8 1 13 4 15 9h-13z" /><Path fill="#dc3c3d" d="M11 44h7v10h-9z" />
    {[55, 188].map((x) => [<Circle key={x} cx={x} cy={70} r={20} fill="#0a1322" />, <Circle key={`${x}a`} cx={x} cy={70} r={12} fill="#dfe7f2" />, <Circle key={`${x}b`} cx={x} cy={70} r={3.5} fill={cor} />])}
  </Svg>
);

const NOMES: Record<Tema, string> = { comprar: "Compra", vender: "Venda", comparar: "Comparação", calculadora: "Calculadora", anuncio: "Anúncio" };
export const CARROS = [COR.sol, "#3f7be8", "#e3e9f2"];

/** Uma lupa por cima do carro: a compra é ver bem antes de decidir. */
const Compra = ({ cor }: { cor: CorTema }) => (
  <View style={{ width: 150, height: 62 }}>
    <View style={{ position: "absolute", left: 0, bottom: 0 }}><Carro cor={COR.sol} largura={118} /></View>
    <Svg viewBox="0 0 60 60" style={{ position: "absolute", right: 0, top: 0, width: 58, height: 58 }}>
      <Circle cx={24} cy={24} r={17} fill="#ffffff" fillOpacity={0.16} stroke={cor.claro} strokeWidth={4} />
      <Path fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round" d="M14 21c1-5 5-8 9-8" />
      <Line x1={37} y1={37} x2={52} y2={52} stroke={cor.claro} strokeWidth={7} strokeLinecap="round" />
    </Svg>
  </View>
);
/** Uma placa espetada ao lado do carro. */
const Venda = ({ cor, placa = "VENDE-SE" }: { cor: CorTema; placa?: string }) => (
  <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
    <View style={{ alignItems: "center" }}>
      <View style={{ backgroundColor: "#fff", borderRadius: 3, borderWidth: 1.5, borderColor: cor.claro, paddingHorizontal: 7, paddingTop: 4, paddingBottom: 3 }}><Text style={{ fontFamily: "Titulo", fontSize: 10, lineHeight: 1.1, color: COR.marinho }}>{placa}</Text></View>
      <View style={{ width: 3, height: 24, backgroundColor: COR.claro }} />
    </View>
    <Carro cor={COR.sol} largura={118} />
  </View>
);
/** O conta-quilómetros, com o ponteiro na zona alta. */
const Calculadora = ({ cor }: { cor: CorTema }) => (
  <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
    <Svg viewBox="0 0 80 50" style={{ width: 74, height: 46 }}>
      <Path fill="none" stroke="#33507d" strokeWidth={7} strokeLinecap="round" d="M8 44A32 32 0 0 1 72 44" />
      <Path fill="none" stroke={cor.claro} strokeWidth={7} strokeLinecap="round" d="M8 44A32 32 0 0 1 56 16.3" />
      {Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (1 - i / 6); return <Line key={i} x1={40 + 21 * Math.cos(a)} y1={44 - 21 * Math.sin(a)} x2={40 + 25 * Math.cos(a)} y2={44 - 25 * Math.sin(a)} stroke="#fff" strokeWidth={1.4} />; })}
      <Line x1={40} y1={44} x2={52} y2={24} stroke={COR.sol} strokeWidth={3} strokeLinecap="round" /><Circle cx={40} cy={44} r={4.5} fill="#fff" />
    </Svg>
    <Carro cor={COR.sol} largura={118} />
  </View>
);

const Cena = ({ tema, cor, carros, placa }: { tema: Tema; cor: CorTema; carros: number; placa?: string }) => (
  tema === "comprar" || tema === "anuncio" ? <Compra cor={cor} /> : tema === "vender" ? <Venda cor={cor} placa={placa} /> : tema === "calculadora" ? <Calculadora cor={cor} />
    : <View style={{ flexDirection: "row", gap: 6, alignItems: "flex-end" }}>{CARROS.slice(0, carros).map((c) => <Carro key={c} cor={c} largura={74} />)}</View>
);

export function Topo({ selo, placa, titulo, carro, autor, data, numero, tema, cor, carros }: { /** No lugar do nome do relatório. */ selo?: string; /** O que diz a placa ao lado do carro, em vez de "VENDE-SE". */ placa?: string; numero?: string; titulo: string; carro: string; autor: string | null; data: string; tema: Tema; cor: CorTema; carros: number }) {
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
      <View style={{ paddingHorizontal: M, paddingTop: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
        <View style={{ flex: 1, paddingBottom: 14 }}>
          <Text style={{ alignSelf: "flex-start", backgroundColor: cor.claro, color: COR.marinho, fontWeight: 600, fontSize: 9, borderRadius: 4, paddingHorizontal: 7, paddingTop: 2.5, paddingBottom: 1.5, marginBottom: 5 }}>{selo ?? NOMES[tema]}</Text>
          <Text style={e.h1}>{titulo}</Text>
          <Text style={{ color: COR.claro, fontSize: 12, marginTop: 3 }}>{carro}</Text>
        </View>
        <Cena placa={placa} tema={tema} cor={cor} carros={carros} />
      </View>
      <View style={{ borderTopWidth: 3, borderTopColor: cor.claro, height: 17 }}>
        <Svg viewBox="0 0 595 14" style={{ width: 595, height: 14 }}><Line x1={0} y1={7} x2={595} y2={7} stroke={COR.sol} strokeWidth={1.8} strokeDasharray="16 12" /></Svg>
      </View>
    </View>
  );
}

/** Com "bottom", a biblioteca perde o rodapé quando há textos calculados: a posição conta-se a partir do topo da folha A4. */
export const Rodape = ({ nota = "O TabelAuto compara preços de anúncios e não faz recomendações. Não são preços de venda. As contas são estimativas e não substituem uma inspeção nem aconselhamento fiscal." }: { nota?: string }) => (
  <View style={e.rodape} fixed>
    <Text style={[e.letraRodape, { width: 430 }]}>{nota}</Text>
    <Text style={[e.letraRodape, { width: 80, textAlign: "right" }]} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
  </View>
);
