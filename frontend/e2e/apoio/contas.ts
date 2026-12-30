import { randomInt } from "node:crypto";
import { expect, request, type APIRequestContext, type Browser, type BrowserContext, type Page, type PlaywrightTestArgs, type PlaywrightTestOptions, type PlaywrightWorkerArgs } from "@playwright/test";
import { CORREIO, SITE } from "./ambiente";

type Funcao = "vendedor" | "gerente";
type Tipo = "particular" | "lojista" | Funcao;
export interface Pessoa { id: string; email: string; nome: string; api: APIRequestContext }

const MORADA = { rua: "Rua das Flores, 10", codigoPostal: "4050-262", localidade: "Porto", concelho: "1312" };

/** Só este formato é apagado no fim (backend/src/qa/e2e.ts). */
export const novoEmail = () => `e2e-${Date.now().toString(36)}${randomInt(1e6)}@exemplo.pt`;
export function novoNif() {
  const base = `5${String(randomInt(1e7)).padStart(7, "0")}`;
  const resto = [...base].reduce((s, d, i) => s + Number(d) * (9 - i), 0) % 11;
  return base + (resto < 2 ? 0 : 11 - resto);
}

/** O último email que chegou ao Mailpit para este endereço, com este texto no assunto. */
export async function lerEmail(para: string, assunto: RegExp): Promise<{ assunto: string; texto: string; anexos: string[] }> {
  let id = "";
  await expect(async () => {
    const { messages } = await (await fetch(`${CORREIO}/api/v1/search?query=${encodeURIComponent(`to:${para}`)}`)).json() as { messages: { ID: string; Subject: string }[] };
    id = messages.find((m) => assunto.test(m.Subject))?.ID ?? "";
    expect(id, `email para ${para}`).not.toBe("");
  }).toPass({ timeout: 45_000 });
  const m = await (await fetch(`${CORREIO}/api/v1/message/${id}`)).json() as { Subject: string; Text: string; Attachments: { FileName: string }[] };
  return { assunto: m.Subject, texto: m.Text, anexos: m.Attachments.map((a) => a.FileName) };
}
export const lerCodigo = async (email: string) => (await lerEmail(email, /código/)).assunto.match(/\d{6}/)![0];

export async function dados<T>(resposta: Promise<import("@playwright/test").APIResponse>): Promise<T> {
  const r = await (await resposta).json();
  expect(r.sucesso, JSON.stringify(r.erro)).toBe(true);
  return r.dados;
}
const novaApi = () => request.newContext({ baseURL: SITE, extraHTTPHeaders: { origin: SITE } });

/** Uma conta nova, já com sessão. Pela API, para cada teste começar no que quer confirmar. */
export async function criarConta(tipo: Exclude<Tipo, Funcao>, nome: string, concelho = MORADA.concelho): Promise<Pessoa> {
  const api = await novaApi(), email = novoEmail();
  const { entradaId } = await dados<{ entradaId: string }>(api.post("/api/contas", { data: { email, nome, morada: { ...MORADA, concelho }, aceitaTermos: true } }));
  const { id } = await dados<{ id: string }>(api.post("/api/sessoes", { data: { entradaId, codigo: await lerCodigo(email) } }));
  if (tipo === "lojista") await dados(api.put("/api/conta/tipo", { data: { tipo, nomeStand: `Stand ${nome}`, nif: novoNif() } }));
  return { id, email, nome, api };
}

/** O link de um convite, tal como chega por email. */
export async function convidar(dono: Pessoa, email = novoEmail(), funcao: Funcao = "vendedor") {
  await dados(dono.api.post("/api/loja/convites", { data: { email, funcao } }));
  const { texto } = await lerEmail(email, /convi|loja|stand/i);
  return { email, link: texto.match(/https?:\/\/\S+/)![0] };
}
export async function criarColaborador(dono: Pessoa, nome: string, funcao: Funcao): Promise<Pessoa> {
  const api = await novaApi(), { email, link } = await convidar(dono, novoEmail(), funcao);
  const { id } = await dados<{ id: string }>(api.post("/api/convites/aceitar", { data: { token: link.match(/[\w-]{43}/)![0], nome, morada: MORADA, aceitaTermos: true } }));
  return { id, email, nome, api };
}

export const criarVendedor = (dono: Pessoa, nome: string) => criarColaborador(dono, nome, "vendedor");
export const criarGerente = (dono: Pessoa, nome: string) => criarColaborador(dono, nome, "gerente");

/** O texto de um PDF, para se confirmar o que lá está escrito. */
export async function lerPdf(bytes: Buffer) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await getDocument({ data: new Uint8Array(bytes) }).promise;
  const paginas = await Promise.all(Array.from({ length: pdf.numPages }, async (_, i) => (await (await pdf.getPage(i + 1)).getTextContent()).items.map((x) => ("str" in x ? x.str : "")).join(" ")));
  return paginas.join("\n");
}

/** Um browser com a sessão desta pessoa, no tamanho do projeto que está a correr. */
export async function abrirComo(browser: Browser, p: Pessoa, opcoes: Parameters<Browser["newContext"]>[0] = {}): Promise<BrowserContext> {
  return browser.newContext({ ...opcoes, storageState: await p.api.storageState() });
}

/** Uma página já com a sessão de uma conta nova. Os resultados são só para quem tem sessão. */
export async function comConta({ browser, contextOptions, viewport }: Pick<PlaywrightTestArgs & PlaywrightWorkerArgs & PlaywrightTestOptions, "browser" | "contextOptions" | "viewport">, tipo: Exclude<Tipo, Funcao>, nome = "Zita Zero"): Promise<Page> {
  return (await abrirComo(browser, await criarConta(tipo, nome), { ...contextOptions, viewport })).newPage();
}

export const CLIO = { operacao: "comprar", marca: "Renault", modelo: "clio", ano: 2018, km: 90_000, combustivel: null, caixa: null, preco: null, reparacao: 0 } as const;
/** Uma consulta de lojista já feita, com as contas do lucro. */
export const criarConsulta = (p: Pessoa, contas: object | null = { operacao: "comprar", objetivo: 1500, reparacao: 600, preco: 9000, iva: true }) =>
  dados<{ id: string; valor: number; mercado: number }>(p.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: CLIO, contas } }));
/** Uma ação sobre a versão mais recente da consulta, como no quadro. */
export async function agirNoProcesso<T = unknown>(p: Pessoa, id: string, corpo: object): Promise<T> {
  const { processo } = await dados<{ processo: { versao: number } }>(p.api.get(`/api/processos/${id}`));
  return dados<T>(p.api.post(`/api/processos/${id}/acoes`, { data: { versao: processo.versao, ...corpo } }));
}
