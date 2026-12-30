import { z } from "zod";
import type { Opcao } from "@/types/ecra.types";
import type { FiltroPedidos, GrupoPedidos } from "@/types/pedido.types";
import { conferirIntervalo, textoIntervalo } from "./filtros";
import { formatarData, formatarKm } from "./formatar";
import { PRAZOS } from "./interesse";
import { aplicarMascara } from "./mascara";
import { regras } from "./regras";

/** Os filtros das solicitações de uma loja. Quem filtra é a API: aqui só se escrevem, se conferem e se leem do endereço da página. */
export const SITUACOES: Opcao<GrupoPedidos>[] = [{ valor: "enviada", rotulo: "Novas" }, { valor: "tratar", rotulo: "Em andamento" }, { valor: "ignorada", rotulo: "Não atendidas" }, { valor: "concluida", rotulo: "Concluídas" }, { valor: "encerrada", rotulo: "Encerradas pelo cliente" }];
/** O que se vê de início: as antigas só aparecem se as pedirem. */
const HABITUAIS = "enviada,tratar";
export const INTERVALOS_PEDIDOS = ["data", "ano", "km"] as const;
type Intervalo = (typeof INTERVALOS_PEDIDOS)[number];
export const LEGENDAS_PEDIDOS: Record<Intervalo, string> = { data: "Data do pedido", ano: "Ano do veículo", km: "Quilómetros" };
export type CampoPedidos = "estado" | "operacao" | "prazo" | "marca" | "distancia" | `${Intervalo}${"Min" | "Max"}`;
export type ValoresPedidos = Record<CampoPedidos, string>;
export const PEDIDOS_SEM_FILTROS: ValoresPedidos = { estado: HABITUAIS, operacao: "", prazo: "", marca: "", distancia: "", dataMin: "", dataMax: "", anoMin: "", anoMax: "", kmMin: "", kmMax: "" };
const CAMPOS = Object.keys(PEDIDOS_SEM_FILTROS) as CampoPedidos[];

const OPERACOES: Opcao[] = [{ valor: "", rotulo: "Compra e venda" }, { valor: "vender", rotulo: "Quer vender" }, { valor: "comprar", rotulo: "Quer comprar" }];
const PRAZOS_PEDIDO: Opcao[] = [{ valor: "", rotulo: "Qualquer" }, ...Object.entries(PRAZOS).map(([valor, rotulo]) => ({ valor, rotulo }))];
const DISTANCIAS: Opcao[] = [{ valor: "", rotulo: "Qualquer" }, ...[25, 50, 100, 200].map((n) => ({ valor: String(n), rotulo: `Até ${formatarKm(n)}` }))];
/** A marca escolhida fica na lista, mesmo que já não haja nenhum pedido dela. */
export const escolhasPedidos = (marca: string, marcas: string[]): { id: "operacao" | "prazo" | "marca" | "distancia"; rotulo: string; opcoes: Opcao[] }[] => [
  { id: "operacao", rotulo: "O cliente", opcoes: OPERACOES }, { id: "prazo", rotulo: "Prazo do cliente", opcoes: PRAZOS_PEDIDO },
  { id: "marca", rotulo: "Marca", opcoes: [{ valor: "", rotulo: "Todas" }, ...(marca && !marcas.includes(marca) ? [...marcas, marca] : marcas).map((m) => ({ valor: m, rotulo: m }))] },
  { id: "distancia", rotulo: "Distância", opcoes: DISTANCIAS },
];

/** Sempre pela mesma ordem, e sem repetir. */
const ordenar = (estado: string) => { const e = estado.split(","); return SITUACOES.map((s) => s.valor).filter((s) => e.includes(s)); };
export const alternarSituacao = (estado: string, s: string) => { const e = estado ? estado.split(",") : []; return ordenar((e.includes(s) ? e.filter((x) => x !== s) : [...e, s]).join(",")).join(","); };

const daLista = (opcoes: Opcao[]) => z.string().refine((v) => opcoes.some((o) => o.valor === v), "Escolha uma opção da lista.");
const { textoOpcional, dataOpcional: data, anoOpcional: ano, kmOpcional: km } = regras;
/** As mesmas regras da API, que volta sempre a conferir. */
export const filtrosPedidosSchema = z.object({
  estado: z.string().transform((e) => ordenar(e).join(",")).pipe(z.string().min(1, "Escolha pelo menos uma situação.")),
  operacao: daLista(OPERACOES), prazo: daLista(PRAZOS_PEDIDO), marca: textoOpcional(60), distancia: daLista(DISTANCIAS), dataMin: data, dataMax: data, anoMin: ano, anoMax: ano, kmMin: km, kmMax: km,
}).superRefine((f, ctx) => {
  for (const i of INTERVALOS_PEDIDOS) conferirIntervalo(f[`${i}Min`], f[`${i}Max`], `${i}Max`, ctx);
}).transform((f) => {
  const usados = Object.entries({ ...f, distancia: f.distancia ? Number(f.distancia) : null }).filter(([c, v]) => v !== null && v !== "" && !(c === "estado" && v === HABITUAIS));
  return Object.fromEntries(usados) as FiltroPedidos;
});

/** Como ficam escritos nos campos. */
export const escreverPedidos = (f: FiltroPedidos): ValoresPedidos => Object.fromEntries(CAMPOS.map((c) => { const v = f[c]; return [c, v === undefined ? PEDIDOS_SEM_FILTROS[c] : c.startsWith("km") ? aplicarMascara(String(v), "km") : String(v)]; })) as ValoresPedidos;
/** O endereço pode ter sido escrito à mão: um filtro que não serve é como se não estivesse lá. */
export function lerFiltrosPedidos(p: URLSearchParams): FiltroPedidos {
  const lido = Object.fromEntries(CAMPOS.map((c) => [c, p.get(c) ?? PEDIDOS_SEM_FILTROS[c]])) as ValoresPedidos, r = filtrosPedidosSchema.safeParse(lido);
  if (r.success) return r.data;
  const maus = new Set(r.error.issues.map((i) => i.path[0]));
  return filtrosPedidosSchema.safeParse(Object.fromEntries(CAMPOS.map((c) => [c, maus.has(c) ? PEDIDOS_SEM_FILTROS[c] : lido[c]]))).data ?? {};
}
/** Para o endereço: os que não se usam saem de lá. */
export const noEndereco = (f: FiltroPedidos): Record<string, string | null> => Object.fromEntries(CAMPOS.map((c) => [c, f[c] === undefined ? null : String(f[c])]));

export interface EtiquetaPedidos { id: string; texto: string; campos: CampoPedidos[] }
const FORMATOS: Record<Intervalo, (v: string | number) => string> = { data: (v) => formatarData(String(v)), ano: String, km: (v) => formatarKm(Number(v)) };
const nomeDe = (opcoes: Opcao[], v: string | number) => opcoes.find((o) => o.valor === String(v))?.rotulo ?? String(v);
/** Uma por filtro em uso, para se ver o que está a filtrar com o painel fechado. */
export function etiquetasPedidos(f: FiltroPedidos): EtiquetaPedidos[] {
  return [
    ...(f.estado ? [{ id: "estado", texto: `Situação: ${ordenar(f.estado).map((s) => nomeDe(SITUACOES, s)).join(", ")}`, campos: ["estado" as const] }] : []),
    ...(f.operacao ? [{ id: "operacao", texto: nomeDe(OPERACOES, f.operacao), campos: ["operacao" as const] }] : []),
    ...(f.prazo ? [{ id: "prazo", texto: `Prazo: ${PRAZOS[f.prazo]}`, campos: ["prazo" as const] }] : []),
    ...(f.marca ? [{ id: "marca", texto: `Marca: ${f.marca}`, campos: ["marca" as const] }] : []),
    ...(f.distancia ? [{ id: "distancia", texto: `Distância: ${nomeDe(DISTANCIAS, f.distancia).toLowerCase()}`, campos: ["distancia" as const] }] : []),
    ...INTERVALOS_PEDIDOS.flatMap((i): EtiquetaPedidos[] => { const texto = textoIntervalo<string | number>(f[`${i}Min`], f[`${i}Max`], FORMATOS[i]); return texto === null ? [] : [{ id: i, texto: `${LEGENDAS_PEDIDOS[i]}: ${texto}`, campos: [`${i}Min`, `${i}Max`] }]; }),
  ];
}
export const tirarDosPedidos = (f: FiltroPedidos, campos: CampoPedidos[]): FiltroPedidos => Object.fromEntries(Object.entries(f).filter(([c]) => !campos.includes(c as CampoPedidos)));
/** Só mostra os novos e os que a loja está a tratar. */
export const mostraNovos = (f: FiltroPedidos) => (f.estado ?? HABITUAIS).split(",").includes("enviada");
