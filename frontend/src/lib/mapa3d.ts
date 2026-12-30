import type { Espera, LugarMapa, MapaPedidos, PedidoCliente } from "@/types/pedido.types";
import { CORES_MAPA } from "./cores";
import { plural } from "./formatar";
import { CONCELHOS, degrauDe, semente } from "./mapa";
import lugares from "./mapa.lugares.json";

/**
 * As contas do mapa em 3D, sem o desenhar. Tudo em longitude e latitude, com as ilhas no sítio certo.
 * Os limites estão em public/mapa e os centros em mapa.lugares.json, feitos por scripts/mapa.mjs.
 */
export type Ponto = [number, number];
/** Os cantos sudoeste e nordeste. */
export type Caixa = [number, number, number, number];
const CONCELHO = lugares.concelhos as Record<string, number[]>, ZONA = lugares.zonas as Record<string, number[]>;
const caixaDe = (l: number[]) => l.slice(3) as Caixa;

export const REGIOES: { nome: string; caixa: Caixa }[] = [
  { nome: "Continente", caixa: [-9.51, 36.95, -6.18, 42.16] }, { nome: "Madeira", caixa: caixaDe(ZONA.Madeira) }, { nome: "Açores", caixa: caixaDe(ZONA["Açores"]) },
];
/** Até onde se pode arrastar: Portugal e um pouco de mar, para não se perder de vista. */
export const LIMITES: Caixa = [-34, 30.5, -3.5, 44];
/** A partir daqui veem-se os concelhos em vez dos distritos. */
export const ZOOM_CONCELHOS = 7.6;
/** Chega a separar pedidos a cerca de 100 metros. O mapa não tem ruas: mais perto do que isto não se via nada. */
export const ZOOM_MAXIMO = 15;
export const INCLINACAO = 52, RUMO = -8;

/** Onde a câmara para. Junto de um concelho mostram-se também os vizinhos. */
export function caixaDoLugar({ zona, concelho, perto }: LugarMapa): Caixa {
  const alvo = CONCELHO[concelho ?? perto ?? ""];
  if (!alvo) return zona && ZONA[zona] ? caixaDe(ZONA[zona]) : REGIOES[0].caixa;
  const [o, s, l, n] = caixaDe(alvo), folga = Math.max(l - o, n - s) * 0.7;
  return [o - folga, s - folga, l + folga, n + folga];
}

/** Inclinado, o que está ao alto fica mais baixo no ecrã: com a caixa inteira, o país ficava pequeno no meio do mar. O que está mais perto parece maior, por isso o centro desce um pouco. */
export function caixaInclinada([o, s, l, n]: Caixa, graus: number): Caixa {
  const meio = (s + n) / 2 - (n - s) * 0.05, metade = ((n - s) / 2) * Math.cos((graus * Math.PI) / 180) * 1.12;
  return graus < 5 ? [o, s, l, n] : [o, meio - metade, l, meio + metade];
}

export interface EstadoForma { cor: string; /** De 0,2 a 1: a altura no mapa. */ nivel: number; atende: boolean }
const formaDe = (n: number, atende: boolean): EstadoForma => { const d = degrauDe(n); return { cor: atende ? CORES_MAPA.atende : CORES_MAPA.fora, nivel: d ? 0.4 + d * 0.15 : 0.2, atende }; };
export function formasDoMapa({ concelhos, distritos }: Pick<MapaPedidos, "concelhos" | "distritos">) {
  const porConcelho = new Map(concelhos.map((c) => [c.codigo, c.pedidos])), porZona = new Map<string, number>(), atende = new Set(distritos);
  for (const c of concelhos) { const z = CONCELHOS[c.codigo]?.zona; if (z) porZona.set(z, (porZona.get(z) ?? 0) + c.pedidos); }
  return {
    porConcelho, porZona,
    concelhos: Object.entries(CONCELHOS).map(([id, c]) => ({ id, ...formaDe(porConcelho.get(id) ?? 0, atende.has(c.zona)) })),
    distritos: Object.keys(ZONA).map((id) => ({ id, ...formaDe(porZona.get(id) ?? 0, atende.has(id)) })),
  };
}

/** O sítio de um pedido no mapa: o da morada, quando a API o diz. Quando só se sabe o concelho, o ponto é inventado dentro dele, sempre o mesmo para o mesmo pedido. */
export function pontoDoPedido({ id, concelho, local }: Pick<PedidoCliente, "id" | "concelho" | "local">): Ponto | null {
  if (local) return local.ponto;
  const l = CONCELHO[concelho.codigo];
  if (!l) return null;
  const s = semente(id), angulo = ((s % 360) * Math.PI) / 180, raio = l[2] * 0.75 * Math.sqrt(((s >>> 9) % 101) / 101);
  return [l[0] + (Math.cos(angulo) * raio) / (111.32 * Math.cos((l[1] * Math.PI) / 180)), l[1] + (Math.sin(angulo) * raio) / 111.32];
}

/** A cor de um pin: há quanto tempo se espera pela loja, se ela já o está a tratar, ou se é antigo. */
export type TomPin = Espera["nivel"] | "tratar" | "antigo";
export const TONS_PIN = ["recente", "atencao", "urgente", "tratar", "antigo"] as const satisfies readonly TomPin[];
type Situado = Pick<PedidoCliente, "grupo" | "espera">;
/** Vários no mesmo pin: conta o que espera há mais tempo. */
export function tomDosPedidos(pedidos: Situado[]): { tom: TomPin; dias: number | null } {
  const espera = pedidos.reduce<Espera | null>((m, p) => (p.espera && (!m || p.espera.dias > m.dias) ? p.espera : m), null);
  return espera ? { tom: espera.nivel, dias: espera.dias } : { tom: pedidos.some((p) => p.grupo === "tratar") ? "tratar" : "antigo", dias: null };
}
export const textoDoPin = (tom: TomPin, dias: number | null) => (dias === null ? (tom === "tratar" ? "A tratar" : "Antigo") : dias ? plural(dias, "dia", "dias") : "Hoje");
/** Os que se mexem no mapa: só os urgentes que esperam há mais tempo. Se todos se mexessem, nenhum dava nas vistas. */
export const maisUrgentes = (pontos: PedidoCliente[], quantos: number) => pontos.filter((p) => p.espera?.nivel === "urgente").toSorted((a, b) => b.espera!.dias - a.espera!.dias).slice(0, quantos).map((p) => p.id);
/** O que cada cor quer dizer, com os dias que a API usa. */
export const legendaDoMapa = ({ atencao, urgente }: MapaPedidos["espera"]): Record<TomPin, string> => ({ recente: atencao === 2 ? "Até 1 dia à espera" : `Até ${atencao - 1} dias à espera`, atencao: `${atencao} a ${urgente - 1} dias`, urgente: `${urgente} dias ou mais`, tratar: "A loja está a tratar", antigo: "Antigas" });

export interface Pin { chave: string; ponto: Ponto; pedidos: number; /** Só quando é um pedido sozinho. */ pedido: PedidoCliente | null; tom: TomPin; /** Há quantos dias espera o mais antigo. */ dias: number | null; /** Estão no mesmo sítio: nem de perto se separam. */ juntos: boolean; /** Quais estão aqui juntos. */ ids: string[]; /** Se forem todos do mesmo. */ concelho: string | null; caixa: Caixa }
type PinSolto = Omit<Pin, "tom" | "dias" | "juntos">;
type PinNoEcra = PinSolto & { /** Em píxeis. */ em: Ponto };
/** Em píxeis: mais perto do que isto, os pins tapavam-se. */
const JUNTAR = 68;
const mundo = ([lon, lat]: Ponto, zoom: number): Ponto => { const t = 512 * 2 ** zoom, s = Math.sin((lat * Math.PI) / 180); return [((lon + 180) / 360) * t, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * t]; };
/**
 * Os pins para esta distância. Os que se tapavam juntam-se num só, com o número, e separam-se ao aproximar.
 * A API só manda os pedidos mais recentes um a um: um concelho com mais do que esses fica sempre com o número certo.
 */
export function pinsDoMapa({ concelhos, pontos }: Pick<MapaPedidos, "concelhos" | "pontos">, zoom: number): Pin[] {
  const soltos: PinSolto[] = [], porId = new Map(pontos.map((p) => [p.id, p]));
  for (const { codigo, pedidos } of concelhos) {
    const dele = pontos.filter((p) => p.concelho.codigo === codigo), l = CONCELHO[codigo];
    if (!l || !pedidos) continue;
    if (dele.length < pedidos) { const ponto: Ponto = [l[0], l[1]]; soltos.push({ chave: codigo, ponto, pedidos, pedido: null, ids: dele.map((p) => p.id), concelho: codigo, caixa: [...ponto, ...ponto] }); continue; }
    for (const p of dele) { const ponto = pontoDoPedido(p)!; soltos.push({ chave: p.id, ponto, pedidos: 1, pedido: p, ids: [p.id], concelho: codigo, caixa: [...ponto, ...ponto] }); }
  }
  const saida: PinNoEcra[] = [];
  for (const s of soltos) {
    const em = mundo(s.ponto, zoom), perto = saida.find((p) => Math.hypot(p.em[0] - em[0], p.em[1] - em[1]) < JUNTAR);
    if (!perto) { saida.push({ ...s, em }); continue; }
    const n = perto.pedidos + s.pedidos, [o, b, l, c] = perto.caixa, [x, y] = s.ponto;
    perto.ponto = [(perto.ponto[0] * perto.pedidos + x * s.pedidos) / n, (perto.ponto[1] * perto.pedidos + y * s.pedidos) / n];
    Object.assign(perto, { pedidos: n, pedido: null, ids: [...perto.ids, ...s.ids], chave: `${perto.chave}+`, concelho: perto.concelho === s.concelho ? s.concelho : null, caixa: [Math.min(o, x), Math.min(b, y), Math.max(l, x), Math.max(c, y)] });
  }
  return saida.map((p) => {
    const [o, s, l, n] = p.caixa, a = mundo([o, s], ZOOM_MAXIMO), b = mundo([l, n], ZOOM_MAXIMO);
    return { ...p, ...tomDosPedidos(p.ids.map((id) => porId.get(id)!)), juntos: p.pedidos > 1 && p.pedidos === p.ids.length && Math.hypot(a[0] - b[0], a[1] - b[1]) < JUNTAR };
  });
}

/** Os que chegaram desde a última vez. A lista vem com os mais recentes à frente: um antigo que volta a entrar não é novidade. */
export function pedidosNovos(pontos: PedidoCliente[], vistos: ReadonlySet<string>): PedidoCliente[] {
  const n = pontos.findIndex((p) => vistos.has(p.id));
  return n === -1 ? pontos : pontos.slice(0, n);
}

/** O mapa em 3D precisa de WebGL 2. Sem ele fica o desenho plano. */
export function temWebGL(): boolean {
  if (typeof WebGL2RenderingContext === "undefined") return false;
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}
/** Junto da loja ou, se ela não atende o seu distrito, no primeiro que atende: é lá que estão os pedidos. */
export const lugarInicial = ({ loja, distritos }: MapaPedidos): LugarMapa => (distritos.includes(loja.zona) || !distritos.length ? { zona: loja.zona, concelho: null, perto: loja.concelho } : { zona: distritos[0], concelho: null, perto: null });
