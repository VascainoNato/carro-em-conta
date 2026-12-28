import type { FiltroZona } from "@/types/zona.types";
import { capitalizar, formatarEuros, formatarKm, nomeModelo } from "./formatar";
import { lerIntervalo, TODOS_MODELOS } from "./intervalo";
import type { Erros } from "./regras";

/** Os filtros do Mercado, pela ordem em que se veem. */
export const FILTROS = ["carro", "combustivel", "caixa", "ano", "km", "preco"] as const;
export type NomeFiltro = (typeof FILTROS)[number];
export const ROTULOS: Record<NomeFiltro, string> = { carro: "Marca e modelo", combustivel: "Combustível", caixa: "Caixa", ano: "Ano", km: "Quilómetros", preco: "Preço" };
type Limite = `${"ano" | "km" | "preco"}${"Min" | "Max"}`;
/** O que está escrito. "…Ligado" guarda a roda de cada filtro: vazio é desligado. */
export type EscritoZona = Record<`${NomeFiltro}Ligado` | Limite | "marca" | "grupo" | "modelo" | "combustivel" | "caixa", string>;
export const NADA: EscritoZona = { carroLigado: "", combustivelLigado: "", caixaLigado: "", anoLigado: "", kmLigado: "", precoLigado: "", marca: "", grupo: "", modelo: "", combustivel: "", caixa: "", anoMin: "", anoMax: "", kmMin: "", kmMax: "", precoMin: "", precoMax: "" };

const FALTA = { ano: "Indique pelo menos um dos anos.", km: "Indique pelo menos um dos valores.", preco: "Indique pelo menos um dos preços." };
/** Só conta o que está ligado, e o que se ligou tem de estar preenchido. A API volta a conferir. */
export function lerFiltrosZona(v: EscritoZona): { filtros?: FiltroZona; erros: Erros<EscritoZona> } {
  const erros: Erros<EscritoZona> = {}, filtros: FiltroZona = {};
  if (v.carroLigado) {
    if (!v.marca) erros.marca = "Escolha a marca."; else if (!v.grupo) erros.grupo = "Escolha o modelo."; else if (!v.modelo) erros.modelo = "Escolha a versão.";
    else Object.assign(filtros, { marca: v.marca }, v.modelo !== TODOS_MODELOS && { modelo: v.modelo });
  }
  if (v.combustivelLigado) { if (v.combustivel) filtros.combustivel = v.combustivel; else erros.combustivel = "Escolha o combustível."; }
  if (v.caixaLigado) { if (v.caixa) filtros.caixa = v.caixa; else erros.caixa = "Escolha a caixa."; }
  for (const c of ["ano", "km", "preco"] as const) {
    if (!v[`${c}Ligado`]) continue;
    const lido = lerIntervalo(v, c, FALTA[c]);
    Object.assign(erros, lido.erros);
    if (lido.dados) Object.assign(filtros, Object.fromEntries(Object.entries(lido.dados).filter(([, n]) => n !== null)));
  }
  return Object.keys(erros).length ? { erros } : { erros, filtros };
}

const CHAVES: Record<NomeFiltro, (keyof FiltroZona)[]> = { carro: ["marca", "modelo"], combustivel: ["combustivel"], caixa: ["caixa"], ano: ["anoMin", "anoMax"], km: ["kmMin", "kmMax"], preco: ["precoMin", "precoMax"] };
const FORMATOS = { ano: String, km: formatarKm, preco: formatarEuros };
export interface EtiquetaZona { id: NomeFiltro; texto: string }
/** Uma por filtro em uso. */
export function etiquetasZona(f: FiltroZona): EtiquetaZona[] {
  const texto = (id: NomeFiltro) => {
    if (id === "carro") return f.marca ? nomeModelo({ marca: f.marca, modelo: f.modelo ?? null }) : null;
    if (id === "combustivel" || id === "caixa") return f[id] ? `${ROTULOS[id]}: ${capitalizar(f[id])}` : null;
    const de = f[`${id}Min`], ate = f[`${id}Max`], ler = FORMATOS[id];
    if (de === undefined && ate === undefined) return null;
    return `${ROTULOS[id]}: ${de === undefined ? `até ${ler(ate!)}` : ate === undefined ? `a partir de ${ler(de)}` : de === ate ? ler(de) : `${ler(de)} a ${ler(ate)}`}`;
  };
  return FILTROS.flatMap((id) => { const t = texto(id); return t ? [{ id, texto: t }] : []; });
}
export const semFiltro = (f: FiltroZona, id: NomeFiltro): FiltroZona => Object.fromEntries(Object.entries(f).filter(([c]) => !CHAVES[id].includes(c as keyof FiltroZona)));
