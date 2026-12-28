import { Circle, G, Line, Path, Svg, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { MarcaEixo, VistaCascata, VistaEstrada, VistaIdades, VistaRegua } from "@/types/relatorio.types";
import type { Tom } from "@/types/ecra.types";
import { COR, type CorTema, e, LARGURA, SINAL } from "./base";
import { Carro } from "./topo";

/** O espaço útil dentro de um cartão da largura toda. */
const DENTRO = LARGURA - 26;

/** Uma etiqueta centrada num ponto, sem sair dos lados. */
const centrada = (x: number, largura: number, total: number) => ({ position: "absolute" as const, width: largura, left: Math.min(total - largura, Math.max(0, (x * total) / 100 - largura / 2)), textAlign: x < 8 ? "left" as const : x > 92 ? "right" as const : "center" as const });

/** A largura do carro, e a estrada onde anda: a mesma nos dois gráficos. */
const LARGURA_CARRO = 46, ALTO_CARRO = (LARGURA_CARRO * 90) / 240;
const Asfalto = ({ d }: { d: string }) => (
  <>
    <Path d={d} fill="none" stroke={COR.marinho} strokeWidth={8} strokeLinejoin="round" />
    <Path d={d} fill="none" stroke={COR.sol} strokeWidth={1.1} strokeDasharray="6 4" strokeLinejoin="round" />
  </>
);
const Marco = ({ x, y, cor, tom }: { x: number; y: number; cor: CorTema; tom?: Tom }) => <Circle cx={x} cy={y} r={3.6} fill={tom ? SINAL[tom].luz : "#fff"} stroke={tom ? "#fff" : cor.forte} strokeWidth={1.8} />;

/** A estrada vai do carro mais barato ao mais caro, e o carro da pessoa está no sítio do seu preço. */
export function Regua({ r, cor }: { r: VistaRegua; cor: CorTema }) {
  const W = 118, chao = r.carro ? 31 : 2, meio = LARGURA_CARRO / 2;
  // O carro e as marcas das pontas não saem da estrada.
  const dentro = (x: number, margem: number) => Math.min(DENTRO - margem, Math.max(margem, (x * DENTRO) / 100));
  return (
    <View>
      <View style={{ height: chao + 41 }}>
        {r.carro && <Text style={[centrada(r.carro.x, 210, DENTRO), { top: 0, fontFamily: "Titulo", fontSize: 11 }, r.carro.x < 22 ? { textAlign: "left", left: 0 } : r.carro.x > 78 ? { textAlign: "right", left: DENTRO - 210 } : {}]}>{r.carro.rotulo}: {r.carro.valor}</Text>}
        <Svg viewBox={`0 0 ${DENTRO} 10`} style={{ position: "absolute", top: chao, left: 0, width: DENTRO, height: 10 }}>
          <Asfalto d={`M0 5H${DENTRO}`} />
          {r.marcas.map((m) => <Marco key={m.id} x={dentro(m.x, 5)} y={5} cor={cor} tom={m.tom} />)}
        </Svg>
        {r.carro && <View style={{ position: "absolute", top: chao - ALTO_CARRO + 4, left: dentro(r.carro.x, meio) - meio }}><Carro cor={COR.sol} largura={LARGURA_CARRO} /></View>}
        {r.marcas.map((m) => (
          <View key={m.id} style={[centrada(m.x, W, DENTRO), { top: chao + 12 }]}>
            <Text style={{ fontWeight: 600 }}>{m.valor}</Text><Text style={e.nota}>{m.rotulo}</Text>
          </View>
        ))}
      </View>
      <Text style={e.nota}>{r.legenda}</Text>
    </View>
  );
}

const ESQ = 52, BAIXO = 16;
type Desenho = (px: (x: number) => number, py: (y: number) => number) => ReactNode;
/** As linhas e os números dos dois lados. Os desenhos vão dentro do mesmo SVG, com as posições em percentagem. */
function Moldura({ eixoX, eixoY, alto: ALTO = 150, direita = 0, porCima, children }: { alto?: number; /** O espaço livre depois do último valor. */ direita?: number; eixoX: MarcaEixo[]; eixoY: MarcaEixo[]; /** O que não cabe num SVG: textos e outros desenhos. */ porCima?: Desenho; children: Desenho }) {
  const px = (x: number) => ESQ + 6 + (direita && 18) + (x * (DENTRO - ESQ - 16 - (direita && direita + 18))) / 100, py = (y: number) => 6 + ((100 - y) * (ALTO - 12)) / 100;
  return (
    <View style={{ height: ALTO + BAIXO }}>
      <Svg viewBox={`0 0 ${DENTRO} ${ALTO}`} style={{ width: DENTRO, height: ALTO }}>
        {eixoY.map((m) => <Line key={m.rotulo} x1={ESQ} x2={DENTRO} y1={py(m.pos)} y2={py(m.pos)} stroke={COR.linha} strokeWidth={0.8} />)}
        {children(px, py)}
      </Svg>
      {eixoY.map((m) => <Text key={m.rotulo} style={[e.nota, { position: "absolute", left: 0, width: ESQ - 6, top: py(m.pos) - 6, textAlign: "right" }]}>{m.rotulo}</Text>)}
      {eixoX.map((m) => <Text key={m.pos} style={[e.nota, { position: "absolute", top: ALTO + 2, width: 60, left: Math.min(DENTRO - 60, px(m.pos) - 30), textAlign: px(m.pos) > DENTRO - 30 ? "right" : "center" }]}>{m.rotulo}</Text>)}
      {porCima?.(px, py)}
    </View>
  );
}
const Legenda = ({ itens }: { itens: { nome: string; desenho: ReactNode }[] }) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14, marginBottom: 6 }}>{itens.map((i) => <View key={i.nome} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>{i.desenho}<Text style={{ fontSize: 9 }}>{i.nome}</Text></View>)}</View>
);

/** O preço da pessoa é um losango amarelo e escuro, para não depender da cor. */
const losango = (x: number, y: number, r: number) => `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}z`;
const FIM = LARGURA_CARRO + 8;
/** O valor fica do lado para onde a estrada não vai: por cima, ou por baixo nos pontos mais baixos do que os vizinhos e no fim, onde está o carro. */
function lugarDoValor(pontos: VistaEstrada["pontos"], i: number) {
  const antes = pontos[i - 1]?.y ?? pontos[i].y, depois = pontos[i + 1]?.y ?? pontos[i].y, { y } = pontos[i], fim = i === pontos.length - 1;
  const baixo = fim || (y <= antes && y <= depois && (y < antes || y < depois));
  return { dx: fim ? 20 : baixo ? 0 : depois > y ? -13 : antes > y ? 13 : 0, dy: baixo ? 7 : -20 };
}

/** Uma estrada que passa por cada ponto e acaba com o carro do site. */
export function Estrada({ v, cor }: { v: VistaEstrada; cor: CorTema }) {
  return (
    <>
      <Legenda itens={[
        { nome: "Preço mediano", desenho: <Svg viewBox="0 0 24 8" style={{ width: 24, height: 8 }}><Line x1={0} x2={24} y1={4} y2={4} stroke={COR.marinho} strokeWidth={7} /><Line x1={2} x2={22} y1={4} y2={4} stroke={COR.sol} strokeWidth={1} strokeDasharray="4 3" /></Svg> },
        ...(v.carro ? [{ nome: v.carro.rotulo, desenho: v.carro.y === null ? <Svg viewBox="0 0 10 10" style={{ width: 10, height: 10 }}><Line x1={5} x2={5} y1={0} y2={10} stroke={cor.forte} strokeWidth={1.6} strokeDasharray="3 2" /></Svg> : <Svg viewBox="0 0 12 12" style={{ width: 11, height: 11 }}><Path d={losango(6, 6, 4.8)} fill={cor.forte} stroke={COR.marinho} strokeWidth={1.2} /></Svg> }] : []),
      ]} />
      <Moldura eixoX={v.eixoX} eixoY={v.eixoY} direita={FIM} porCima={(px, py) => {
        const fim = v.pontos.at(-1)!;
        return (
          <>
            {v.pontos.map((p, i) => { const { dx, dy } = lugarDoValor(v.pontos, i); return <Text key={i} style={{ position: "absolute", width: 60, left: px(p.x) - 30 + dx, top: py(p.y) + dy, textAlign: "center", fontSize: 8.5, fontWeight: 600 }}>{p.valor}</Text>; })}
            <View style={{ position: "absolute", left: px(fim.x) + 8, top: py(fim.y) - ALTO_CARRO - 1 }}><Carro cor={COR.sol} largura={LARGURA_CARRO} /></View>
          </>
        );
      }}>{(px, py) => {
        const fim = v.pontos.at(-1)!, d = `${v.pontos.map((p, i) => `${i ? "L" : "M"}${px(p.x)} ${py(p.y)}`).join("")}L${px(fim.x) + FIM} ${py(fim.y)}`;
        return (
          <>
            {v.carro && v.carro.y === null && <Line x1={px(v.carro.x)} x2={px(v.carro.x)} y1={4} y2={146} stroke={cor.forte} strokeWidth={1.4} strokeDasharray="4 3" />}
            <Asfalto d={d} />
            {v.pontos.map((p, i) => <Marco key={i} x={px(p.x)} y={py(p.y)} cor={cor} />)}
            {v.carro && v.carro.y !== null && <Path d={losango(px(v.carro.x), py(v.carro.y), 7)} fill={cor.forte} stroke="#fff" strokeWidth={1.6} />}
          </>
        );
      }}</Moldura>
    </>
  );
}

/** Cores que se leem no branco e que quem não distingue cores também separa. O tracejado ajuda. */
export const LINHAS = [{ cor: "#c98500", traco: undefined }, { cor: "#1a56c4", traco: "6 3" }, { cor: "#00897b", traco: "2 2.5" }];
export function Idades({ v, alto }: { v: VistaIdades; alto?: number }) {
  return (
    <>
      <Legenda itens={v.linhas.map((l, i) => ({ nome: l.nome, desenho: <Svg viewBox="0 0 22 6" style={{ width: 22, height: 6 }}><Line x1={0} x2={22} y1={3} y2={3} stroke={LINHAS[i].cor} strokeWidth={2.4} strokeDasharray={LINHAS[i].traco} /></Svg> }))} />
      <Moldura alto={alto} eixoX={v.eixoX} eixoY={v.eixoY}>{(px, py) => v.linhas.map((l, i) => (
        <G key={l.id}>
          <Path fill="none" stroke={LINHAS[i].cor} strokeWidth={2} strokeDasharray={LINHAS[i].traco} d={l.pontos.map((p, j) => `${j ? "L" : "M"}${px(p.x)} ${py(p.y)}`).join("")} />
          {l.pontos.map((p) => <Circle key={p.x} cx={px(p.x)} cy={py(p.y)} r={2.6} fill={LINHAS[i].cor} stroke="#fff" strokeWidth={0.8} />)}
        </G>
      ))}</Moldura>
    </>
  );
}

export const Cascata = ({ v, cor }: { v: VistaCascata; cor: CorTema }) => (
  <>
    {v.passos.map((p, i) => (
      <View key={p.rotulo} style={[{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 3.4 }, i ? { borderTopWidth: 1, borderTopColor: COR.linha } : {}, p.total ? e.forte : {}]}>
        <Text style={{ width: 170 }}>{p.rotulo}</Text>
        <View style={{ flex: 1, height: 11 }}><View style={{ position: "absolute", left: `${p.inicio}%`, width: `${p.largura}%`, minWidth: 1.5, height: 11, borderRadius: 1.5, backgroundColor: p.total ? cor.forte : cor.barra }} /></View>
        <Text style={{ width: 74, textAlign: "right" }}>{p.valor}</Text>
      </View>
    ))}
    {v.nota && <Text style={[e.nota, { marginTop: 5 }]}>{v.nota}</Text>}
  </>
);
