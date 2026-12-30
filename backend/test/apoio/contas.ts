import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { criarApp } from '../../src/api.ts';
import { carregarConcelhos } from '../../src/coletor/concelhos.ts';
import { criarFicheiros } from '../../src/ficheiros/disco.ts';
import { hashToken } from '../../src/hooks/conta.hook.ts';
import type { Fila } from '../../src/types/fila.types.ts';
import type { Email } from '../../src/types/email.types.ts';
import type { Contas } from '../../src/types/sessao.types.ts';
import { criarCentral } from '../../src/tempoReal/central.ts';
import { ligarChat } from '../../src/tempoReal/ligacao.ts';
import { bd } from './bd.ts';

const servidores: Server[] = [];
const pastas: string[] = [], chats: { fechar: () => void }[] = [];
after(async () => { for (const c of chats) c.fechar(); for (const s of servidores) { s.close(); s.closeAllConnections(); } for (const p of pastas) await rm(p, { recursive: true, force: true }); });

/** Aceita os pedidos e não faz nada com eles. */
export const SEM_FILA: Fila = { abrir: async () => async () => {}, abrirEmails: async () => async () => {}, abrirAvisos: async () => async () => {} };
export const morada = { rua: 'Rua das Flores, 10', codigoPostal: '4050-262', localidade: 'Porto', concelho: '1312' };

/** A API inteira com um banco em memória, um correio falso e contas já com sessão. */
export async function comContas({ sinal, ...opcoes }: Partial<Contas> & { /** Segundos entre sinais do WebSocket. */ sinal?: number } = {}) {
  const db = await bd();
  await carregarConcelhos(db);
  const emails: (Email & { para: string })[] = [];
  const pasta = await mkdtemp(path.join(tmpdir(), 'qc-chat-')), central = criarCentral();
  pastas.push(pasta);
  const siteUrl = 'http://localhost:3100', s = criarApp(db, 'real', {
    correio: { enviar: async m => { emails.push(m as Email & { para: string }); } }, moradas: { procurar: async () => null, centroDe: async () => null }, relatorios: { proposta: async () => null, criar: async () => null }, fila: SEM_FILA,
    segredo: 's'.repeat(32), siteUrl, avisos: central.avisos, ficheiros: criarFicheiros(pasta), recuperacaoPara: 'equipa@exemplo.pt', stockPara: 'stock@exemplo.pt', partilhaStands: true, cookieSeguro: false, proxyIndicaIp: false, ...opcoes,
  }).listen(0);
  servidores.push(s);
  chats.push(ligarChat(s, { db, central, siteUrl, sinal }));
  await new Promise(r => s.once('listening', r));
  const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api`;
  const pedir = async (metodo: string, caminho: string, corpo?: unknown, cookie = '') => {
    const r = await fetch(`${base}${caminho}`, { method: metodo, headers: { ...(corpo !== undefined && { 'content-type': 'application/json' }), cookie }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    return { estado: r.status, json: await r.json() as any, cookie: (r.headers.get('set-cookie') ?? '').split(';')[0]! };
  };
  const abrirSessao = async (id: string, token: string) => {
    await db.query("insert into sessao (token_hash, conta_id, expira_em) values ($1, $2, now() + interval '1 day')", [hashToken(token), id]);
    return `sessao=${token}`;
  };
  /** Uma conta particular com sessão aberta, sem passar pelo email. */
  const conta = async (nome: string) => {
    const id: string = (await db.query(`insert into conta (email, nome, rua, codigo_postal, localidade, concelho_codigo, termos_versao, termos_aceites_em)
      values ($1, $2, $3, $4, $5, $6, 'v', now()) returning id`, [`${nome}@exemplo.pt`, nome, morada.rua, morada.codigoPostal, morada.localidade, morada.concelho])).rows[0].id;
    return { id, nome, email: `${nome}@exemplo.pt`, cookie: await abrirSessao(id, `token-${nome}`) };
  };
  let nifs = 0;
  /** Um lojista com a loja aberta. */
  const lojista = async (nome: string) => {
    const c = await conta(nome), nif = ['123456789', '500000000', '501964843'][nifs++]!;
    const { json } = await pedir('PUT', '/conta/tipo', { tipo: 'lojista', nomeStand: `Auto ${nome}`, nif }, c.cookie);
    return { ...c, loja: json.dados.loja.id as string };
  };
  /** O token do último convite enviado para este email. */
  const tokenDe = (email: string) => emails.filter(m => m.para === email).map(m => m.texto.match(/\/convite#([\w-]{43})/)?.[1]).filter(Boolean).at(-1)!;
  const codigoDe = (email: string) => emails.filter(m => m.para === email).map(m => m.texto.match(/\b\d{6}\b/)?.[0]).filter(Boolean).at(-1)!;
  /** Alguém que entrou pelo caminho todo: convite e dados. */
  const entrar = async (nome: string, dono: { cookie: string }, funcao: 'vendedor' | 'gerente') => {
    const email = `${nome}@exemplo.pt`;
    await pedir('POST', '/loja/convites', { email, funcao }, dono.cookie);
    const r = await pedir('POST', '/convites/aceitar', { token: tokenDe(email), nome, morada, aceitaTermos: true });
    return { id: r.json.dados.id as string, nome, email, cookie: r.cookie, conta: r.json.dados };
  };
  const vendedor = (nome: string, dono: { cookie: string }) => entrar(nome, dono, 'vendedor'), gerente = (nome: string, dono: { cookie: string }) => entrar(nome, dono, 'gerente');
  return { pasta, siteUrl, lojista, vendedor, gerente, tokenDe, codigoDe, db, emails, base, servidor: s, pedir, conta, abrirSessao };
}
