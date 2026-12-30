import { createHash, randomBytes } from "node:crypto";
import { ErroHttp } from "@/lib/http";
import { montarProposta } from "@/lib/vistaProposta";
import { montarRelatorioViatura } from "@/lib/vistaViatura";
import { montarPartilha, nomeFicheiro, semContas, semPretendido } from "@/lib/vistaPartilha";
import type { Avaliacao } from "@/types/avaliacao.types";
import type { Resposta, RespostaSucesso } from "@/types/api.types";
import type { Consulta, Vistos } from "@/types/consulta.types";
import type { Conta } from "@/types/conta.types";
import type { RelatorioViatura } from "@/types/garagem.types";
import type { ModeloComparado } from "@/types/mercado.types";
import type { Partilha, PedidoPartilha, ResultadoPartilha } from "@/types/partilha.types";
import type { PropostaPublica } from "@/types/proposta.types";
import type { Simulacao } from "@/types/simulacao.types";
import { apagar, guardar, ler } from "./armazem";
import { criarFila } from "./limites";
import { limpar } from "./limpeza";
import { desenharPdf, desenharProposta } from "./pdf";

/** Na Vercel é um binding, declarado em vercel.json. */
const API = process.env.API_URL ?? "http://127.0.0.1:3333";
/** Mudar quando o desenho mudar, para não se servirem ficheiros antigos. */
const VERSAO = 17;

/** Em nome de quem se pergunta à API: a sessão de quem está no site ou, nos PDF que a fila envia por email, um bilhete que só abre essa consulta. */
export interface Quem { cookie?: string; bilhete?: string }
const NINGUEM: Quem = {};

async function pedirComMeta<T>(caminho: string, corpo?: unknown, { cookie, bilhete }: Quem = NINGUEM): Promise<RespostaSucesso<T>> {
  let r: Resposta<T>;
  try {
    r = await (await fetch(new URL(`api${caminho}`, API).href, {
      method: corpo ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(15_000),
      headers: { ...(corpo ? { "content-type": "application/json" } : {}), ...(bilhete ? { "x-bilhete": bilhete } : cookie && { cookie }) }, body: corpo ? JSON.stringify(corpo) : undefined,
    })).json();
  } catch { throw new ErroHttp("API_INDISPONIVEL", "Não foi possível contactar o servidor."); }
  if (!r.sucesso) throw new ErroHttp(r.erro.codigo, r.erro.mensagem, r.erro.pedidoId, r.erro.campos);
  return r;
}
const pedir = async <T>(caminho: string, corpo?: unknown, quem?: Quem) => (await pedirComMeta<T>(caminho, corpo, quem)).dados;

interface Calculado { pedido: PedidoPartilha; resultado: ResultadoPartilha; /** O dia da consulta, quando se partilha uma já feita. */ precosDe?: string; /** O número da consulta, se isto for mesmo o que lá ficou guardado. */ numero?: string }
type Guardada = Consulta & { visto: Partial<Vistos["avaliacao"] & Vistos["comparacao"]> | null };

/** Na calculadora podem-se experimentar outros valores sem os guardar: esse resultado não é o da consulta, e não leva o número dela. */
function mesmasContas(guardada: Guardada, p: PedidoPartilha): boolean {
  if (p.tipo === "comparacao" || !p.contas) return true;
  if (guardada.tipo === "comparacao" || !guardada.contas) return false;
  const suas: Record<string, unknown> = { perfil: "lojista", mediana: null, ...guardada.contas }, estas: Record<string, unknown> = { ...p.contas };
  return [...new Set([...Object.keys(suas), ...Object.keys(estas)])].every((c) => (suas[c] ?? null) === (estas[c] ?? null));
}

/** Refaz as contas na API. O que vem do navegador é só o que a pessoa escreveu, e é a API que o valida. De uma consulta já feita, os preços são os que a API guardou nesse dia. */
async function calcular({ consulta, ...p }: PedidoPartilha, quem: Quem): Promise<Calculado> {
  const guardada = consulta ? await pedir<Guardada>(`/conta/consultas/${encodeURIComponent(consulta)}`, undefined, quem) : null;
  const visto = guardada?.visto, precosDe = visto ? guardada.feitaEm : undefined, numero = visto && mesmasContas(guardada, p) ? guardada.numero : undefined;
  if (p.tipo === "comparacao") {
    const modelos = visto?.modelos ?? await pedir<ModeloComparado[]>("/comparacoes", { modelos: p.modelos }, quem);
    return { pedido: { ...p, modelos: modelos.map((m) => m.filtro) }, resultado: { tipo: "comparacao", modelos }, precosDe, numero };
  }
  const daConsulta = visto?.avaliacao && guardada?.tipo !== "comparacao" ? visto.avaliacao : null;
  // O carro também é o que ficou guardado. Só as contas podem mudar, porque na calculadora se experimentam outros valores.
  // O intervalo que a pessoa pretende só vai se o pedido o trouxer: em "só o preço de mercado" não vem, e não pode sair da consulta guardada.
  const pretende = Boolean(p.entrada.precoMin || p.entrada.precoMax);
  const doCarro = daConsulta && guardada && guardada.tipo !== "comparacao" ? { ...guardada.entrada, operacao: p.entrada.operacao } : p.entrada, entrada = pretende ? doCarro : semPretendido(doCarro);
  // O link também: é ele que diz que anúncio fica de fora da média.
  const anuncio = guardada?.tipo === "anuncio" ? guardada.link : p.anuncio;
  const avaliacao = daConsulta ? { ...daConsulta, ...(!pretende && daConsulta.intervalo && { intervalo: null }) } : await pedir<Avaliacao>("/avaliacoes", { ...entrada, ...(anuncio && { anuncio }) }, quem);
  const mediana = p.contas?.mediana ?? avaliacao.precos?.mercado;
  return { pedido: { ...p, entrada, ...(anuncio && { anuncio }) }, resultado: { tipo: "avaliacao", avaliacao, simulacao: p.contas && mediana ? await pedir<Simulacao>("/simulacoes", { ...p.contas, mediana }, quem) : null }, precosDe, numero };
}

/** O stand, ou só o primeiro nome. Quem não tem sessão recebe o mesmo relatório, sem nome. */
const nomeDe = (quem: Quem) => (quem.cookie || quem.bilhete ? pedir<Conta>("/conta", undefined, quem).then((c) => c.loja?.nome ?? c.stand?.nome ?? c.nome.split(" ")[0], () => null) : null);

/** Os que abrem, e os que estão parados porque a consulta foi cancelada. Os que não vierem acabaram de vez. */
async function estadoLinks(codigos: string[]): Promise<{ ativos: string[]; suspensos: string[] }> {
  const { dados, meta } = await pedirComMeta<string[]>("/partilhas/ativas", { codigos });
  return { ativos: dados, suspensos: Array.isArray(meta?.suspensos) ? meta.suspensos : [] };
}
/** Um link parado volta se a consulta for reativada: o ficheiro fica. */
const linksPorAcabar = async (codigos: string[]) => { const { ativos, suspensos } = await estadoLinks(codigos); return [...ativos, ...suspensos]; };
/** O código de um link com dono. Os de quem não tem conta só acabam com o prazo. */
const codigoComDono = async (nome: string) => {
  const p: Partilha | null = JSON.parse((await ler(nome))?.toString() ?? "null");
  return p?.comDono ? p.codigo : null;
};
/** A limpeza nunca estraga o pedido de quem a pôs a correr. */
const arrumar = () => void limpar(linksPorAcabar, codigoComDono).catch((e) => console.error("Limpeza dos ficheiros falhou:", e?.codigo ?? e?.code ?? "desconhecida"));
const naFila = criarFila(3, 30);

/** Quantos dias funciona um link partilhado. */
const VALIDADE = 90;
const ficheiroDe = (codigo: string) => `partilha-${codigo}.json`;

/** Guarda o resultado como a pessoa o vê. O código é longo e ao acaso: só quem recebe o link o conhece. */
export async function criarPartilha(pedido: PedidoPartilha, quem: Quem): Promise<Pick<Partilha, "codigo" | "expiraEm">> {
  const [calculado, autor] = await Promise.all([calcular(pedido, quem), nomeDe(quem)]);
  const codigo = randomBytes(16).toString("hex"), agora = Date.now(), expiraEm = new Date(agora + VALIDADE * 86_400_000).toISOString();
  const partilha: Partilha = { codigo, criadaEm: new Date(agora).toISOString(), expiraEm, autor, comDono: autor !== null, ...calculado };
  // Primeiro o dono: um link que ele não pudesse revogar nunca chega a existir.
  if (autor !== null) { const { titulo, carro } = montarPartilha(calculado.pedido, calculado.resultado); await pedir("/conta/partilhas", { codigo, titulo: `${titulo}: ${carro}`.slice(0, 200), consulta: pedido.consulta }, quem); }
  await guardar(ficheiroDe(codigo), JSON.stringify(partilha));
  arrumar();
  return { codigo, expiraEm };
}

/** Um link fora do prazo, ou que o dono revogou, é apagado e responde como se nunca tivesse existido. O de uma consulta cancelada também não abre, mas fica guardado. */
export async function lerPartilha(codigo: string): Promise<Partilha | null> {
  if (!/^[0-9a-f]{32}$/.test(codigo)) return null;
  const dados = await ler(ficheiroDe(codigo));
  if (!dados) return null;
  const partilha: Partilha = JSON.parse(dados.toString());
  if (Date.parse(partilha.expiraEm) > Date.now()) {
    if (!partilha.comDono) return partilha;
    const { ativos, suspensos } = await estadoLinks([codigo]);
    if (ativos.includes(codigo)) return partilha;
    if (suspensos.includes(codigo)) return null;
  }
  await apagar(ficheiroDe(codigo));
  return null;
}

/** Null se foi desativada, se já passou o prazo ou se o código não existe. */
export async function lerProposta(codigo: string): Promise<PropostaPublica | null> {
  if (!/^[0-9a-f]{32}$/.test(codigo)) return null;
  return pedir<PropostaPublica>("/propostas/ler", { codigo }).catch((e) => { if (e instanceof ErroHttp && e.codigo === "NAO_ENCONTRADO") return null; throw e; });
}

export type PedidoRelatorio = { proposta: string } | { viatura: string } | { pedido: PedidoPartilha } | { codigo: string } | { consulta: string; /** Só o preço do mercado, para quem não pode ver o lucro. */ semContas?: boolean };

/** O que a pessoa pediu numa consulta já feita, tal como ficou guardado. */
async function pedidoDe({ consulta, semContas: esconder }: { consulta: string; semContas?: boolean }, quem: Quem): Promise<PedidoPartilha> {
  const c = await pedir<Consulta>(`/conta/consultas/${encodeURIComponent(consulta)}`, undefined, quem);
  if (c.tipo === "comparacao") return { tipo: c.tipo, consulta, modelos: c.modelos };
  const pedido: PedidoPartilha = { tipo: "avaliacao", consulta, entrada: c.entrada, ...(c.tipo === "calculadora" && { ferramenta: c.tipo }), ...(c.tipo === "anuncio" && { anuncio: c.link }), contas: c.contas && (c.tipo === "calculadora" ? c.contas : { perfil: "lojista", ...c.contas, mediana: null }) };
  return esconder ? semContas(pedido) : pedido;
}

/** Desenha o relatório, guarda-o e devolve-o. O mesmo resultado, no mesmo dia, usa o ficheiro que já existe. */
export async function criarRelatorio(r: PedidoRelatorio, quem: Quem): Promise<{ nome: string; titulo: string; carro: string; dados: Buffer }> {
  // Não se guarda: tem o nome do cliente, e pode ser desativada.
  if ("proposta" in r) {
    const p = await lerProposta(r.proposta);
    if (!p) throw new ErroHttp("NAO_ENCONTRADO", "Esta proposta já não está disponível.");
    const vista = montarProposta(p);
    return { nome: `${nomeFicheiro(vista, "proposta")}.pdf`, titulo: vista.titulo, carro: vista.carro, dados: await naFila(() => desenharProposta(vista)) };
  }
  // Também não se guarda: é de um carro da garagem, e o preço muda todas as semanas.
  if ("viatura" in r) {
    const [dados, autor] = await Promise.all([pedir<RelatorioViatura>(`/garagem/${encodeURIComponent(r.viatura)}/relatorio`, undefined, quem), nomeDe(quem)]), vista = montarRelatorioViatura(dados);
    return { nome: `${nomeFicheiro(vista, "tabelauto-garagem")}.pdf`, titulo: vista.titulo, carro: vista.carro, dados: await naFila(() => desenharPdf(vista, autor, new Date().toISOString())) };
  }
  const partilha = "codigo" in r ? await lerPartilha(r.codigo) : null;
  if ("codigo" in r && !partilha) throw new ErroHttp("NAO_ENCONTRADO", "Este link já não existe.");
  const [{ pedido, resultado, precosDe, numero }, autor] = partilha ? [partilha, partilha.autor] : await Promise.all([calcular("consulta" in r ? await pedidoDe(r, quem) : (r as { pedido: PedidoPartilha }).pedido, quem), nomeDe(quem)]);
  const vista = montarPartilha(pedido, resultado), data = precosDe ?? partilha?.criadaEm ?? new Date().toISOString();
  const marca = createHash("sha256").update(JSON.stringify([VERSAO, pedido, resultado, autor, data.slice(0, 10), numero])).digest("hex").slice(0, 32);
  const { titulo, carro } = vista, nome = nomeFicheiro(vista), ficheiro = `${nome}-${marca}.pdf`;
  const existente = await ler(ficheiro);
  if (existente) return { nome: `${nome}.pdf`, titulo, carro, dados: existente };
  const dados = await naFila(() => desenharPdf(vista, autor, data, numero));
  await guardar(ficheiro, dados);
  arrumar();
  return { nome: `${nome}.pdf`, titulo, carro, dados };
}
