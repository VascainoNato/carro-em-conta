import { guardar, registarFonte } from '../../src/coletor/comparar.ts';
import { hoje } from '../../src/config/datas.ts';
import { criarEnvioAviso } from '../../src/services/notificacao.service.ts';
import type { AnuncioLido } from '../../src/types/anuncio.types.ts';
import type { Contas } from '../../src/types/sessao.types.ts';
import { comContas, SEM_FILA } from './contas.ts';

const an = (id: number): AnuncioLido => ({ idExterno: String(id), url: 'https://x.pt', titulo: 'Mini Cooper 1.6', preco: 6000 + id * 250, ano: 2009, km: 200_000 + id * 1000, combustivel: 'gasolina', caixa: 'manual', marca: 'Mini', modelo: 'cooper' });
export const entrada = { operacao: 'vender', marca: 'Mini', modelo: 'cooper', ano: 2009, km: 206_000, combustivel: null, caixa: null, preco: 7777, reparacao: 0 };
export const NEGOCIO = { intencao: 'negocio', prazo: '1-mes' };
/** A Ana é do Porto. Um stand fica no Porto, outro em Braga e o terceiro em Faro. */
export async function montar(opcoes: Partial<Contas> = {}) {
  const porEmail: number[] = [], fila = { ...SEM_FILA, abrirAvisos: async () => async (_: unknown, n: number) => { porEmail.push(n); } }, m = await comContas({ fila, ...opcoes });
  await registarFonte(m.db, 'a', 'teste'); await guardar(m.db, 'a', { anuncios: Array.from({ length: 9 }, (_, i) => an(i)), completa: true, nota: null }, hoje());
  const porto = await m.lojista('porto'), braga = await m.lojista('braga'), faro = await m.lojista('faro'), ana = await m.conta('ana');
  for (const [l, codigo] of [[braga, '0303'], [faro, '0805']] as const) await m.db.query('update conta set concelho_codigo = $2 where id = $1', [l.id, codigo]);
  const consultar = async (mais = {}, corpo = {}) => (await m.pedir('POST', '/conta/consultas', { tipo: 'avaliacao', entrada: { ...entrada, ...mais }, contas: null, interesse: NEGOCIO, ...corpo }, ana.cookie)).json.dados.id as string;
  const enviar = (consulta: string, zonas: string[] | null = ['Porto'], quem = ana, confirmo: unknown = true) => m.pedir('POST', '/solicitacoes', { consulta, zonas, confirmo }, quem.cookie);
  const mudar = (id: string, estado: string, quem = ana) => m.pedir('PATCH', `/solicitacoes/${id}`, { estado }, quem.cookie);
  const opcoes_ = async (id: string) => (await m.pedir('GET', `/solicitacoes/opcoes?consulta=${id}`, undefined, ana.cookie)).json.dados;
  const sino = async (c: { cookie: string }, tipo = 'solicitacao-nova') => ((await m.pedir('GET', '/notificacoes', undefined, c.cookie)).json.dados as any[]).filter(n => n.tipo === tipo);
  const email = async (id: number) => { await criarEnvioAviso({ db: m.db, siteUrl: m.siteUrl, correio: { enviar: async e => { m.emails.push(e as never); } } })(id, false); return m.emails.at(-1) as any; };
  return { ...m, fila, porEmail, porto, braga, faro, ana, consultar, enviar, mudar, opcoes: opcoes_, sino, email };
}
