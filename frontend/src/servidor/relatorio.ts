import { createHash, randomBytes } from "node:crypto";
import { ErroHttp } from "@/lib/http";
import { montarPartilha, nomeFicheiro } from "@/lib/vistaPartilha";
import type { Avaliacao } from "@/types/avaliacao.types";
import type { Resposta } from "@/types/api.types";
import type { Consulta, Vistos } from "@/types/consulta.types";
import type { Conta } from "@/types/conta.types";
import type { ModeloComparado } from "@/types/mercado.types";
import type { Partilha, PedidoPartilha, ResultadoPartilha } from "@/types/partilha.types";
import type { Simulacao } from "@/types/simulacao.types";
import { apagar, guardar, ler } from "./armazem";
import { criarFila } from "./limites";
import { limpar } from "./limpeza";
import { desenharPdf } from "./pdf";

/** Na Vercel é um binding, declarado em vercel.json. */
const API = process.env.API_URL ?? "http://127.0.0.1:3333";
/** Mudar quando o desenho mudar, para não se servirem ficheiros antigos. */
const VERSAO = 10;

async function pedir<T>(caminho: string, corpo?: unknown, cookie?: string): Promise<T> {
  let r: Resposta<T>;
  try {
    r = await (await fetch(new URL(`api${caminho}`, API).href, {
      method: corpo ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(15_000),
      headers: { ...(corpo ? { "content-type": "application/json" } : {}), ...(cookie && { cookie }) }, body: corpo ? JSON.stringify(corpo) : undefined,
    })).json();
  } catch { throw new ErroHttp("API_INDISPONIVEL", "Não foi possível falar com o servidor."); }
  if (!r.sucesso) throw new ErroHttp(r.erro.codigo, r.erro.mensagem, r.erro.pedidoId, r.erro.campos);
  return r.dados;
}

interface Calculado { pedido: PedidoPartilha; resultado: ResultadoPartilha; /** O dia da consulta, quando se partilha uma já feita. */ precosDe?: string }
type Guardada = Consulta & { visto: Partial<Vistos["avaliacao"] & Vistos["comparacao"]> | null };

/** Refaz as contas na API. O que vem do navegador é só o que a pessoa escreveu, e é a API que o valida. De uma consulta já feita, os preços são os que a API guardou nesse dia. */
async function calcular({ consulta, ...p }: PedidoPartilha, cookie: string | null): Promise<Calculado> {
  const guardada = consulta ? await pedir<Guardada>(`/conta/consultas/${encodeURIComponent(consulta)}`, undefined, cookie ?? undefined) : null;
  const visto = guardada?.visto, precosDe = visto ? guardada.feitaEm : undefined;
  if (p.tipo === "comparacao") {
    const modelos = visto?.modelos ?? await pedir<ModeloComparado[]>("/comparacoes", { modelos: p.modelos });
    return { pedido: { ...p, modelos: modelos.map((m) => m.filtro) }, resultado: { tipo: "comparacao", modelos }, precosDe };
  }
  const daConsulta = visto?.avaliacao && guardada?.tipo !== "comparacao" ? visto.avaliacao : null;
  // O carro também é o que ficou guardado. Só as contas podem mudar, porque na calculadora se experimentam outros valores.
  const entrada = daConsulta && guardada && guardada.tipo !== "comparacao" ? { ...guardada.entrada, operacao: p.entrada.operacao } : p.entrada;
  const avaliacao = daConsulta ?? await pedir<Avaliacao>("/avaliacoes", entrada);
  const mediana = p.contas?.mediana ?? avaliacao.precos?.mercado;
  return { pedido: { ...p, entrada }, resultado: { tipo: "avaliacao", avaliacao, simulacao: p.contas && mediana ? await pedir<Simulacao>("/simulacoes", { ...p.contas, mediana }) : null }, precosDe };
}

/** O stand, ou só o primeiro nome. Quem não tem sessão recebe o mesmo relatório, sem nome. */
const nomeDe = (cookie: string | null) => (cookie ? pedir<Conta>("/conta", undefined, cookie).then((c) => c.loja?.nome ?? c.stand?.nome ?? c.nome.split(" ")[0], () => null) : null);

const linksAtivos = (codigos: string[]) => pedir<string[]>("/partilhas/ativas", { codigos });
/** O código de um link com dono. Os de quem não tem conta só acabam com o prazo. */
const codigoComDono = async (nome: string) => {
  const p: Partilha | null = JSON.parse((await ler(nome))?.toString() ?? "null");
  return p?.comDono ? p.codigo : null;
};
/** A limpeza nunca estraga o pedido de quem a pôs a correr. */
const arrumar = () => void limpar(linksAtivos, codigoComDono).catch((e) => console.error("Limpeza dos ficheiros falhou:", e?.codigo ?? e?.code ?? "desconhecida"));
const naFila = criarFila(3, 30);

/** Quantos dias funciona um link partilhado. */
const VALIDADE = 90;
const ficheiroDe = (codigo: string) => `partilha-${codigo}.json`;

/** Guarda o resultado como a pessoa o vê. O código é longo e ao acaso: só quem recebe o link o conhece. */
export async function criarPartilha(pedido: PedidoPartilha, cookie: string | null): Promise<Pick<Partilha, "codigo" | "expiraEm">> {
  const [calculado, autor] = await Promise.all([calcular(pedido, cookie), nomeDe(cookie)]);
  const codigo = randomBytes(16).toString("hex"), agora = Date.now(), expiraEm = new Date(agora + VALIDADE * 86_400_000).toISOString();
  const partilha: Partilha = { codigo, criadaEm: new Date(agora).toISOString(), expiraEm, autor, comDono: autor !== null, ...calculado };
  // Primeiro o dono: um link que ele não pudesse revogar nunca chega a existir.
  if (autor !== null) { const { titulo, carro } = montarPartilha(calculado.pedido, calculado.resultado); await pedir("/conta/partilhas", { codigo, titulo: `${titulo}: ${carro}`.slice(0, 200) }, cookie ?? undefined); }
  await guardar(ficheiroDe(codigo), JSON.stringify(partilha));
  arrumar();
  return { codigo, expiraEm };
}

/** Um link fora do prazo, ou que o dono revogou, é apagado e responde como se nunca tivesse existido. */
export async function lerPartilha(codigo: string): Promise<Partilha | null> {
  if (!/^[0-9a-f]{32}$/.test(codigo)) return null;
  const dados = await ler(ficheiroDe(codigo));
  if (!dados) return null;
  const partilha: Partilha = JSON.parse(dados.toString());
  if (Date.parse(partilha.expiraEm) > Date.now() && (!partilha.comDono || (await linksAtivos([codigo])).length > 0)) return partilha;
  await apagar(ficheiroDe(codigo));
  return null;
}

export type PedidoRelatorio = { pedido: PedidoPartilha } | { codigo: string } | { consulta: string };

/** O que a pessoa pediu numa consulta já feita, tal como ficou guardado. */
async function pedidoDe(consulta: string, cookie: string | null): Promise<PedidoPartilha> {
  const c = await pedir<Consulta>(`/conta/consultas/${encodeURIComponent(consulta)}`, undefined, cookie ?? undefined);
  if (c.tipo === "comparacao") return { tipo: c.tipo, consulta, modelos: c.modelos };
  return { tipo: "avaliacao", consulta, entrada: c.entrada, contas: c.contas && (c.tipo === "calculadora" ? c.contas : { perfil: "lojista", ...c.contas, mediana: null }) };
}

/** Desenha o relatório, guarda-o e devolve-o. O mesmo resultado, no mesmo dia, usa o ficheiro que já existe. */
export async function criarRelatorio(r: PedidoRelatorio, cookie: string | null): Promise<{ nome: string; titulo: string; carro: string; dados: Buffer }> {
  const partilha = "codigo" in r ? await lerPartilha(r.codigo) : null;
  if ("codigo" in r && !partilha) throw new ErroHttp("NAO_ENCONTRADO", "Este link já não existe.");
  const [{ pedido, resultado, precosDe }, autor] = partilha ? [partilha, partilha.autor] : await Promise.all([calcular("consulta" in r ? await pedidoDe(r.consulta, cookie) : (r as { pedido: PedidoPartilha }).pedido, cookie), nomeDe(cookie)]);
  const vista = montarPartilha(pedido, resultado), data = precosDe ?? partilha?.criadaEm ?? new Date().toISOString();
  const marca = createHash("sha256").update(JSON.stringify([VERSAO, pedido, resultado, autor, data.slice(0, 10)])).digest("hex").slice(0, 32);
  const { titulo, carro } = vista, nome = nomeFicheiro(vista), ficheiro = `${nome}-${marca}.pdf`;
  const existente = await ler(ficheiro);
  if (existente) return { nome: `${nome}.pdf`, titulo, carro, dados: existente };
  const dados = await naFila(() => desenharPdf(vista, autor, data));
  await guardar(ficheiro, dados);
  arrumar();
  return { nome: `${nome}.pdf`, titulo, carro, dados };
}
