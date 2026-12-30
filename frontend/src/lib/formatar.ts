import type { Filtro, Limites } from "@/types/mercado.types";
import { separarMilhares } from "./mascara";

const data = new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const diaMes = new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const lerData = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Recebe AAAA-MM-DD, sem hora, por isso lê e escreve em UTC. */
export const formatarData = (iso: string) => data.format(lerData(iso));
export const formatarDiaMes = (iso: string) => diaMes.format(lerData(iso));

/** Milhares com ponto, como nos campos dos formulários. */
export const formatarNumero = (n: number) => `${n < 0 ? "−" : ""}${separarMilhares(String(Math.abs(Math.round(n))))}`;
export const formatarEuros = (n: number) => `${formatarNumero(n)}\u00a0€`;
/** Para valores que a pessoa escreveu: mostra os cêntimos, quando existem. */
export function formatarValor(n: number): string {
  const centimos = Math.round(Math.abs(n) * 100), resto = centimos % 100;
  return resto ? `${n < 0 ? "−" : ""}${separarMilhares(String(Math.floor(centimos / 100)))},${String(resto).padStart(2, "0")}\u00a0€` : formatarEuros(n);
}
export const formatarKm = (n: number) => `${formatarNumero(n)}\u00a0km`;
/** Quanto falta: "45 s", "12 min" ou "3 h". */
export const formatarEspera = (s: number) => (s < 60 ? `${s} s` : s < 3600 ? `${Math.ceil(s / 60)} min` : `${Math.ceil(s / 3600)} h`);

const hora = new Intl.DateTimeFormat("pt-PT", { hour: "2-digit", minute: "2-digit" });
const dia = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long" });
const diaAno = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric" });
/** "Hoje, 14:05", "Ontem, 09:30", "3 de março" ou, noutro ano, "3 de março de 2025". No relógio de quem visita. */
export function formatarQuando(iso: string, agora: Date): string {
  const d = formatarDia(iso, agora);
  return d === "Hoje" || d === "Ontem" ? `${d}, ${formatarHora(iso)}` : d;
}
export const eHoje = (iso: string, agora = new Date()) => new Date(iso).toDateString() === agora.toDateString();
export const formatarHora = (iso: string) => hora.format(new Date(iso));
export function formatarDia(iso: string, agora: Date): string {
  const d = new Date(iso), ontem = new Date(agora);
  ontem.setDate(ontem.getDate() - 1);
  if (d.toDateString() === agora.toDateString()) return "Hoje";
  if (d.toDateString() === ontem.toDateString()) return "Ontem";
  return (d.getFullYear() === agora.getFullYear() ? dia : diaAno).format(d);
}
/** "Ana Maria Silva" -> "AS" */
export const iniciaisDe = (nome: string) => nome.trim().split(/\s+/).filter((_, i, l) => i === 0 || i === l.length - 1).map((p) => p.charAt(0)).join("").toUpperCase();

export const plural = (n: number, um: string, varios: string) => `${formatarNumero(n)} ${n === 1 ? um : varios}`;

/** Numa conta, ou todas as linhas têm cêntimos ou nenhuma tem. */
export function formatarContas(valores: number[]): string[] {
  if (valores.every((n) => Math.round(n * 100) % 100 === 0)) return valores.map(formatarEuros);
  return valores.map((n) => { const t = formatarValor(n); return t.includes(",") ? t : t.replace("\u00a0€", ",00\u00a0€"); });
}

/** "88.000" -> 88000. Só para números sem cêntimos. Vazio ou sem algarismos -> null. */
export function lerInteiro(texto: string): number | null {
  const n = texto.replace(/\D/g, "");
  return n ? Number(n) : null;
}

/** "6.500,50" -> 6500.5 */
export function lerEuros(texto: string): number | null {
  const n = texto.replace(/[^\d,]/g, "").replace(",", ".");
  return /\d/.test(n) ? Number(n) : null;
}

const FONTES: Record<string, string> = { carmine: "Carmine", hatudo: "HáTudo", santogal: "Santogal", matrizauto: "MatrizAuto", spoticar: "Spoticar", custojusto: "CustoJusto", thecarapi: "TheCarApi", standvirtual: "Standvirtual", piscapisca: "PiscaPisca", olx: "OLX" };
export function nomeFonte(id: string) {
  // Na TheCarApi, cada pesquisa é uma fonte: "thecarapi_mini".
  if (id.startsWith("thecarapi_")) return `TheCarApi: ${capitalizar(id.slice(10).replaceAll("_", " "))}`;
  const base = id.replace(/_mock$/, "");
  return `${FONTES[base] ?? base}${base === id ? "" : " (simulado)"}`;
}

const NOMES: Record<string, string> = { hibrido: "Híbrido", eletrico: "Elétrico", gpl: "GPL", automatica: "Automática", serie: "Série", gti: "GTI", rs: "RS", amg: "AMG", gr: "GR", opc: "OPC", sd: "SD", se: "SE", versao: "(versão", nao: "não", indicada: "indicada)" };
/** Modelos que se escrevem com letras maiúsculas: GLC, HR-V, CX-5, XC40, ID.3… */
const SIGLAS = /^((rs|sq)\d|(cla|cls|gl[abceks]|eq[abcesv]|[chz]r-v|cr-[xz]|c-hr|lbx|nsx|mcv|mg[abf]?|mgtf|[ehz]s|zt(-t)?|ct|gs|is|l[cs]|nx|r[cxz]|sc|ux)|(cx|mx)-?\d+|(xc|ex|ec|ev)\d+|id\.\d)$/;
export const capitalizar = (t: string) => t.split(" ").map((p) => NOMES[p] ?? (SIGLAS.test(p) ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1))).join(" ");
/** Só o modelo: "Série 3", ou "Todos os modelos". */
export const soModelo = (f: Pick<Filtro, "modelo">) => (f.modelo === null ? "Todos os modelos" : capitalizar(f.modelo));
export const nomeModelo = (f: Pick<Filtro, "marca" | "modelo">) => (f.modelo === null ? `${f.marca} (todos os modelos)` : `${f.marca} ${capitalizar(f.modelo)}`);

type Ano = Pick<Limites, "anoMin" | "anoMax"> & { ano?: number | null };
type Km = Pick<Limites, "kmMin" | "kmMax"> & { km?: number | null };
const conhecido = (n?: number | null) => typeof n === "number";
/** "de 2018", "de 2018 a 2021", "desde 2018" ou "até 2021". Vazio sem ano nenhum. */
export function textoAno({ ano, anoMin, anoMax }: Ano): string {
  if (ano) return `de ${ano}`;
  if (anoMin && anoMax) return anoMin === anoMax ? `de ${anoMin}` : `de ${anoMin} a ${anoMax}`;
  return anoMin ? `desde ${anoMin}` : anoMax ? `até ${anoMax}` : "";
}
/** "80.000 km", "entre 50.000 e 100.000 km", "desde 50.000 km" ou "até 100.000 km". */
export function textoKm({ km, kmMin, kmMax }: Km): string {
  if (conhecido(km)) return formatarKm(km!);
  if (conhecido(kmMin) && conhecido(kmMax)) return `entre ${formatarNumero(kmMin!)} e ${formatarKm(kmMax!)}`;
  return conhecido(kmMin) ? `desde ${formatarKm(kmMin!)}` : conhecido(kmMax) ? `até ${formatarKm(kmMax!)}` : "";
}
/** "9.000 € a 11.000 €", "desde 9.000 €" ou "até 11.000 €". */
export function textoPrecos(min?: number | null, max?: number | null): string {
  if (min && max) return `${formatarValor(min)} a ${formatarValor(max)}`;
  return min ? `desde ${formatarValor(min)}` : max ? `até ${formatarValor(max)}` : "";
}
export const comAno = (nome: string, a: Ano) => [nome, textoAno(a)].filter(Boolean).join(" ");
/** Nome do modelo para escolher: os que têm várias versões vêm juntos num grupo. */
export const nomeGrupo = (m: { grupo: string | null; modelo: string }) => m.grupo ?? capitalizar(m.modelo);

export function detalheFiltro(f: Filtro): string {
  return [
    textoAno(f).replace(/^de /, ""), f.versao, f.combustivel && capitalizar(f.combustivel), f.caixa && capitalizar(f.caixa),
    conhecido(f.km) ? `cerca de ${formatarKm(f.km!)}` : textoKm(f),
  ].filter(Boolean).join(" · ") || "Todos os anos";
}
