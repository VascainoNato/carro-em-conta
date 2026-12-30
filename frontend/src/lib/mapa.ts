import type { LugarMapa } from "@/types/pedido.types";
import dados from "./mapa.dados.json";
import { simples } from "./texto";

/**
 * O mapa de Portugal, em unidades de 100 metros. O desenho está em mapa.dados.json, feito por scripts/mapa.mjs.
 * Pesa muito: só se importa de componentes carregados à parte.
 */
interface Forma { d: string; /** x, y, largura e altura. */ caixa: number[]; /** O ponto mais longe das fronteiras, e a folga à volta dele. */ centro: number[] }
export interface FormaConcelho extends Forma { nome: string; zona: string }
export const CONCELHOS: Record<string, FormaConcelho> = dados.concelhos;
export const ZONAS: Record<string, Forma> = dados.zonas;
export const FONTE_MAPA = "Limites: Direção-Geral do Território (DGT), CAOP, CC BY 4.0. Contornos simplificados; Madeira e Açores fora da posição e da escala.";
export const concelhosDe = (zona: string) => Object.entries(CONCELHOS).filter(([, c]) => c.zona === zona).map(([codigo, c]) => ({ codigo, ...c }));

/** O quadro onde se desenha. */
export const QUADRO = { largura: 800, altura: 1000 };
export interface Vista { k: number; x: number; y: number }
const PAIS = [60, 0, 4100, 5880], FOLGA = 1.12, /** Quantas vezes o concelho cabe no quadro, para se verem os vizinhos. */ VIZINHOS = 2.6;
function enquadrar([x, y, l, a]: number[], folga: number): Vista {
  const k = Math.min(QUADRO.largura / (l * folga), QUADRO.altura / (a * folga));
  return { k, x: QUADRO.largura / 2 - (x + l / 2) * k, y: QUADRO.altura / 2 - (y + a / 2) * k };
}
export function vistaDe({ zona, concelho, perto }: LugarMapa): Vista {
  const alvo = CONCELHOS[concelho ?? perto ?? ""];
  return alvo ? enquadrar(alvo.caixa, VIZINHOS) : zona && ZONAS[zona] ? enquadrar(ZONAS[zona].caixa, FOLGA) : enquadrar(PAIS, 1.02);
}
/** Onde fica no quadro, em percentagem. */
export const noQuadro = (v: Vista, x: number, y: number) => ({ x: ((x * v.k + v.x) / QUADRO.largura) * 100, y: ((y * v.k + v.y) / QUADRO.altura) * 100 });

/** Quantos há, em cinco degraus: dão a altura no mapa. */
const DEGRAUS = [0, 1, 2, 5, 10];
export const degrauDe = (n: number) => DEGRAUS.findLastIndex((de) => n >= de);

export interface Marcador { chave: string; x: number; y: number; /** Um pedido, com a marca na placa. */ pedido?: { id: string; marca: string }; /** Vários, só com o número. */ grupo?: { concelho: string; quantos: number } }
interface Ponto { id: string; marca: string }
/** Em píxeis. A placa cresce com o nome da marca, que nunca aparece cortado. */
const placaDe = (marca: string) => ({ l: 30 + marca.length * 7, a: 26 }), NUMERO = { l: 30, a: 30 }, NA_COLUNA = 4;
/** Um número certo para cada pedido: a placa não muda de sítio de cada vez que se abre a página. */
export const semente = (id: string) => [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/**
 * Onde se põe cada pedido. Só se sabe o concelho, por isso o ponto é inventado dentro dele: nunca é a morada.
 * As placas não se tapam: quando não cabem, fica o número de pedidos do concelho. "largura" é a do quadro no ecrã, em píxeis.
 */
export function marcadores(concelhos: { codigo: string; pedidos: number; pontos: Ponto[] }[], v: Vista, largura: number): Marcador[] {
  const px = QUADRO.largura / largura, ocupados: number[][] = [];
  const cabe = (x: number, y: number, { l, a }: { l: number; a: number }) => { const r = [x - (l * px) / 2, y - (a * px) / 2, l * px, a * px]; return r[0] >= 0 && r[1] >= 0 && r[0] + r[2] <= QUADRO.largura && r[1] + r[3] <= QUADRO.altura && !ocupados.some((o) => r[0] < o[0] + o[2] && o[0] < r[0] + r[2] && r[1] < o[1] + o[3] && o[1] < r[1] + r[3]) ? r : null; };
  const pct = (x: number, y: number) => ({ x: (x / QUADRO.largura) * 100, y: (y / QUADRO.altura) * 100 });
  const saida: Marcador[] = [];
  const lugares = concelhos.flatMap((c) => { const f = CONCELHOS[c.codigo]; if (!f || !c.pedidos) return []; const x = f.centro[0] * v.k + v.x, y = f.centro[1] * v.k + v.y; return x < 0 || y < 0 || x > QUADRO.largura || y > QUADRO.altura ? [] : [{ ...c, cx: x, cy: y, r: f.centro[2] * v.k }]; });
  // Primeiro guarda-se o sítio do número de cada um, para uma placa grande não tapar o vizinho.
  const reservas = new Map(lugares.map((l) => [l.codigo, [l.cx - (NUMERO.l * px) / 2, l.cy - (NUMERO.a * px) / 2, NUMERO.l * px, NUMERO.a * px]]));
  for (const l of lugares) {
    ocupados.length = 0; ocupados.push(...[...reservas].filter(([codigo]) => codigo !== l.codigo).map(([, r]) => r), ...saida.flatMap((m) => { if (!m.pedido) return []; const { l, a } = placaDe(m.pedido.marca); return [[(m.x / 100) * QUADRO.largura - (l * px) / 2, (m.y / 100) * QUADRO.altura - (a * px) / 2, l * px, a * px]]; }));
    const n = l.pontos.length, altura = 32 * px, postos: { p: Ponto; x: number; y: number }[] = [];
    if (n === l.pedidos && n <= NA_COLUNA) for (const [i, p] of l.pontos.entries()) {
      const s = semente(p.id), angulo = ((s % 360) * Math.PI) / 180, raio = n === 1 ? l.r * 0.5 * ((s % 97) / 97) : 0;
      const sitios = [[l.cx + Math.cos(angulo) * raio, l.cy + Math.sin(angulo) * raio + (i - (n - 1) / 2) * altura], [l.cx, l.cy + (i - (n - 1) / 2) * altura]], bom = sitios.find(([x, y]) => cabe(x, y, placaDe(p.marca)));
      if (!bom) break;
      ocupados.push(cabe(bom[0], bom[1], placaDe(p.marca))!); postos.push({ p, x: bom[0], y: bom[1] });
    }
    if (n && postos.length === n && n === l.pedidos) { for (const { p, x, y } of postos) saida.push({ chave: p.id, ...pct(x, y), pedido: p }); reservas.delete(l.codigo); }
    else saida.push({ chave: l.codigo, ...pct(l.cx, l.cy), grupo: { concelho: l.codigo, quantos: l.pedidos } });
  }
  return saida;
}

const DISTRITO = "Distrito: ", REGIOES = ["Madeira", "Açores"];
const LUGARES: { texto: string; lugar: LugarMapa }[] = [
  ...Object.keys(ZONAS).map((zona) => ({ texto: REGIOES.includes(zona) ? zona : `${DISTRITO}${zona}`, lugar: { zona, concelho: null, perto: null } })),
  ...Object.entries(CONCELHOS).map(([concelho, c]) => ({ texto: `${c.nome} (${c.zona})`, lugar: { zona: c.zona, concelho, perto: null } })).toSorted((a, b) => a.texto.localeCompare(b.texto, "pt")),
];
/** Sem ligar a acentos. Os que começam pelo que se escreveu vêm primeiro. */
export function procurarLugar(texto: string): string[] {
  const t = simples(texto);
  if (!t) return [];
  return LUGARES.map((l) => ({ l, onde: simples(l.texto.replace(DISTRITO, "")).indexOf(t) })).filter((x) => x.onde >= 0).toSorted((a, b) => Number(a.onde > 0) - Number(b.onde > 0)).slice(0, 12).map((x) => x.l.texto);
}
export const lugarDe = (texto: string) => LUGARES.find((l) => l.texto === texto)?.lugar ?? null;
