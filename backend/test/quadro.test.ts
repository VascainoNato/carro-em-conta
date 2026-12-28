import test from 'node:test';
import assert from 'node:assert/strict';
import { acoesPara, destinosDe, passoDe } from '../src/config/processos.ts';
import { comContas } from './apoio/contas.ts';
import { readFile } from 'node:fs/promises';

type M = Awaited<ReturnType<typeof comContas>>;
type P = { id: string; cookie: string };
type C = { id: string | null; nome: string };
const entrada = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 };
async function consulta(m: M, p: P, km = 80000) {
  const { id } = (await m.pedir('POST', '/conta/consultas', { entrada: { ...entrada, km }, contas: { operacao: 'comprar', objetivo: 1500, reparacao: 500, preco: 9000, iva: true } }, p.cookie)).json.dados;
  await m.db.query(`update consulta set resultado = $2::jsonb where id = $1`, [id, JSON.stringify({ mercado: 12000, valor: 8940, veredicto: { codigo: 'so-se-baixar', mensagem: 'Só se baixar 60 €' } })]);
  return id as string;
}
async function loja() {
  const m = await comContas(), dono = await m.lojista('dono'), gil = await m.gerente('gil', dono), rita = await m.vendedor('rita', dono), ze = await m.vendedor('ze', dono);
  const ver = async (p: P) => (await m.pedir('GET', '/loja/quadro', undefined, p.cookie)).json.dados as { versao: number; colunas: (C & { id: string; ativa: boolean; total: number; origem: string | null })[] };
  const gravar = (p: P, versao: number, colunas: C[], destinos = {}) => m.pedir('PUT', '/loja/quadro', { versao, colunas, destinos }, p.cookie);
  const agir = (id: string, p: P, corpo: object) => m.pedir('POST', `/processos/${id}/acoes`, corpo, p.cookie);
  const total = async (p: P, coluna: string) => (await m.pedir('GET', `/processos?coluna=${coluna}`, undefined, p.cookie)).json.meta.total;
  return { m, dono, gil, rita, ze, ver, gravar, agir, total };
}
const DE_ORIGEM: C[] = [['consultas', 'Consultas'], ['avaliacao', 'Em avaliação'], ['alteracoes', 'Alterações pedidas'], ['aprovadas', 'Aprovadas'], ['proposta', 'Proposta ao cliente'], ['concluidas', 'Concluídas']].map(([id, nome]) => ({ id: id!, nome: nome! }));
/** As de origem, com uma da loja antes das concluídas. */
const COM_OFICINA = [...DE_ORIGEM.slice(0, 5), { id: null, nome: 'Na oficina' }, DE_ORIGEM[5]!];
const sem = (lista: C[], ...ids: string[]) => lista.filter(c => !ids.includes(c.id!));

test('regras: o que se pode fazer depende das colunas que a loja usa', () => {
  const autor = { autor: true, gerente: false }, colega = { autor: false, gerente: false }, gerente = { autor: false, gerente: true };
  assert.deepEqual(acoesPara('consulta', autor, ['consultas', 'concluidas']), ['fechar', 'perder']); assert.deepEqual(acoesPara('consulta', autor, ['consultas', 'proposta', 'concluidas']), ['propor', 'perder']);
  const colunas = [{ id: 'consultas', origem: 'consultas' as const }, { id: 'aprovadas', origem: 'aprovadas' as const }, { id: 'x', origem: null }, { id: 'y', origem: null }], p = (estado: any, mais = {}) => ({ estado, coluna: null, aprovada: false, ...mais });
  assert.deepEqual(destinosDe(p('consulta'), autor, colunas), ['x', 'y']); assert.deepEqual(destinosDe(p('consulta'), gerente, colunas), ['x', 'y']); assert.deepEqual(destinosDe(p('consulta'), colega, colunas), []);
  assert.deepEqual(destinosDe(p('propria', { coluna: 'x' }), autor, colunas), ['consultas', 'y']); assert.deepEqual(destinosDe(p('propria', { coluna: 'x', aprovada: true }), autor, colunas), ['consultas', 'aprovadas', 'y']);
  assert.deepEqual(destinosDe(p('avaliacao'), autor, colunas), [], 'à espera do gerente, ninguém a tira de lá');
  // Sem a coluna por onde voltavam, um engano desfaz-se pela primeira.
  assert.deepEqual([destinosDe(p('feito'), autor, colunas), destinosDe(p('feito'), gerente, colunas), destinosDe(p('recusada'), autor, colunas)], [['consultas'], [], ['consultas']]);
  assert.deepEqual([passoDe('aprovada', 'Aprovadas'), passoDe('aprovada', 'Luz verde'), passoDe('propria', 'Aprovadas'), passoDe('consulta', null)], [undefined, 'Luz verde', 'Aprovadas', undefined]);
});
test('só o lojista edita; a equipa lê; outra loja fica como estava', async () => {
  const { m, dono, gil, rita, ver, gravar } = await loja(), outro = await m.lojista('outro'), ana = await m.conta('ana');
  assert.deepEqual((await ver(rita)).colunas.map(c => c.nome), DE_ORIGEM.map(c => c.nome));
  for (const p of [gil, rita, ana]) assert.equal((await gravar(p, 0, COM_OFICINA)).estado, 403);
  const r = await gravar(dono, 0, COM_OFICINA); assert.deepEqual([r.estado, r.json.dados.versao, r.json.dados.colunas.length], [200, 1, 7]);
  for (const p of [gil, rita]) assert.equal((await ver(p)).colunas[5]!.nome, 'Na oficina');
  assert.deepEqual([(await ver(outro)).versao, (await ver(outro)).colunas.length], [0, 6]);
  // Uma coluna de outra loja não existe aqui.
  const alheia = r.json.dados.colunas[5].id; assert.equal((await gravar(outro, 0, [DE_ORIGEM[0]!, { id: alheia, nome: 'Minha' }, DE_ORIGEM[5]!])).estado, 400);
  assert.equal((await m.pedir('GET', `/processos?coluna=${alheia}`, undefined, outro.cookie)).json.meta.total, 0);
});
test('início e fim fixos, avaliação junta, nomes certos, até 12; editar ao mesmo tempo avisa', async () => {
  const { dono, ver, gravar } = await loja(), erro = async (c: C[]) => (await gravar(dono, 0, c)).estado;
  const nova = (nome: string): C => ({ id: null, nome }), meio = (...c: C[]) => [DE_ORIGEM[0]!, ...c, DE_ORIGEM[5]!];
  for (const c of [sem(DE_ORIGEM, 'consultas'), sem(DE_ORIGEM, 'concluidas'), [...DE_ORIGEM].reverse(), sem(DE_ORIGEM, 'aprovadas'), meio(nova(' ')), meio(nova('x'.repeat(31))), meio(nova('Oficina'), nova('oficina')), meio(...Array.from({ length: 11 }, (_, i) => nova(`C${i}`)))]) assert.equal(await erro(c), 400);
  assert.equal((await ver(dono)).versao, 0);
  const r = await Promise.all([gravar(dono, 0, COM_OFICINA), gravar(dono, 0, sem(DE_ORIGEM, 'proposta'))]);
  assert.deepEqual(r.map(x => x.estado).sort(), [200, 409]); assert.equal(r.find(x => x.estado === 409)!.json.erro.codigo, 'QUADRO_MUDOU');
});
test('mover: não aprova nada, mantém a aprovação e as contas, e fica no histórico', async () => {
  const { m, dono, gil, rita, ze, ver, gravar, agir, total } = await loja(), id = await consulta(m, rita);
  await gravar(dono, 0, COM_OFICINA); const oficina = (await ver(rita)).colunas[5]!.id;
  assert.equal((await agir(id, ze, { acao: 'mover', versao: 0, coluna: oficina })).estado, 404); assert.equal((await agir(id, rita, { acao: 'mover', versao: 0, coluna: 'aprovadas' })).estado, 403);
  const a = (await agir(id, rita, { acao: 'mover', versao: 0, coluna: oficina })).json.dados;
  assert.deepEqual([a.processo.estado, a.processo.passo, a.processo.coluna, a.processo.aprovada, a.processo.destinos, a.eventos[0].dados], ['propria', 'Na oficina', oficina, false, ['consultas'], { de: 'Consultas', para: 'Na oficina' }]);
  assert.deepEqual([await total(rita, oficina), await total(rita, 'consultas'), await total(ze, oficina), await total(gil, oficina)], [1, 0, 0, 1]);
  await agir(id, rita, { acao: 'pedir', versao: 1 }); await agir(id, gil, { acao: 'aprovar', versao: 2, valor: 8500 });
  // O gerente também arruma o quadro.
  const b = (await agir(id, gil, { acao: 'mover', versao: 3, coluna: oficina })).json.dados; assert.deepEqual([b.processo.aprovada, b.consulta.valor], [true, 8500]);
  const c = (await agir(id, rita, { acao: 'mover', versao: 4, coluna: 'aprovadas' })).json.dados; assert.deepEqual([c.processo.estado, c.processo.aprovada, c.consulta.valor], ['aprovada', true, 8500]);
  await agir(id, rita, { acao: 'mover', versao: 5, coluna: oficina });
  // O nome chega às listas e ao desempenho.
  for (const [p, onde] of [[rita, '/conta/consultas'], [gil, '/loja/consultas']] as const) assert.deepEqual((await m.pedir('GET', onde, undefined, p.cookie)).json.dados.map((x: any) => [x.estado, x.passo]), [['propria', 'Na oficina']]);
  assert.deepEqual((await m.pedir('GET', '/loja/desempenho?dias=30', undefined, gil.cookie)).json.dados.estados, [{ estado: 'propria', passo: 'Na oficina', total: 1 }]);
  assert.equal((await agir(id, rita, { acao: 'fechar', versao: 6, precoFinal: 8400 })).json.dados.processo.coluna, null);
});
test('eliminar com consultas: pede o destino, nada se perde, e nunca vão para aprovadas', async () => {
  const { m, dono, rita, ze, ver, gravar, agir, total } = await loja(), a = await consulta(m, rita), b = await consulta(m, ze, 90000);
  await gravar(dono, 0, COM_OFICINA); const oficina = (await ver(dono)).colunas[5]!.id;
  await agir(a, rita, { acao: 'mover', versao: 0, coluna: oficina }); await agir(b, ze, { acao: 'mover', versao: 0, coluna: oficina });
  // Uma cancelada também muda: se for reativada, tem de estar em algum sítio.
  await m.pedir('DELETE', `/conta/consultas/${b}`, undefined, ze.cookie);
  assert.equal((await ver(dono)).colunas[5]!.total, 2);
  for (const destinos of [{}, { [oficina]: 'aprovadas' }, { [oficina]: 'concluidas' }, { [oficina]: oficina }]) assert.equal((await gravar(dono, 1, DE_ORIGEM, destinos)).json.erro.campos[0].campo, `destinos.${oficina}`);
  assert.equal((await ver(dono)).versao, 1);
  assert.equal((await gravar(dono, 1, DE_ORIGEM, { [oficina]: 'proposta' })).estado, 200);
  assert.equal(await total(dono, 'proposta'), 1); await m.pedir('POST', `/conta/consultas/${b}/reativar`, undefined, ze.cookie); assert.equal(await total(dono, 'proposta'), 2);
  const { eventos, processo } = (await m.pedir('GET', `/processos/${a}`, undefined, rita.cookie)).json.dados;
  assert.deepEqual([processo.versao, eventos[0].quem, eventos[0].dados], [2, 'dono', { de: 'Na oficina', para: 'Proposta ao cliente', eliminada: true }]);
});
test('sem avaliação nem proposta: saem, o negócio fecha-se à mesma, e podem voltar', async () => {
  const { m, dono, gil, rita, ver, gravar, agir, total } = await loja(), a = await consulta(m, rita), b = await consulta(m, rita, 90000);
  await agir(a, rita, { acao: 'pedir', versao: 0 }); await agir(b, rita, { acao: 'propor', versao: 0 });
  const curto = [{ id: 'consultas', nome: 'Entrada' }, DE_ORIGEM[5]!];
  assert.equal((await gravar(dono, 0, curto, { avaliacao: 'consultas' })).json.erro.campos[0].campo, 'destinos.proposta'); assert.equal(await total(dono, 'avaliacao'), 1, 'ou muda tudo, ou nada');
  assert.equal((await gravar(dono, 0, curto, { avaliacao: 'consultas', proposta: 'consultas' })).estado, 200);
  assert.equal(await total(dono, 'consultas'), 2);
  const pode = (await m.pedir('GET', `/processos/${a}`, undefined, rita.cookie)).json.dados.processo; assert.deepEqual([pode.estado, pode.acoes, pode.destinos], ['consulta', ['fechar', 'perder'], []]);
  assert.equal((await agir(a, rita, { acao: 'pedir', versao: 2 })).estado, 403);
  // Nas listas, voltou a ser só uma consulta.
  assert.ok((await m.pedir('GET', '/conta/consultas', undefined, rita.cookie)).json.dados.every((c: any) => c.estado === undefined));
  await agir(a, rita, { acao: 'fechar', versao: 2, precoFinal: 8000 }); const v = (await agir(a, rita, { acao: 'mover', versao: 3, coluna: 'consultas' })).json.dados.processo; assert.deepEqual([v.estado, v.precoFinal], ['consulta', null]);
  assert.deepEqual((await ver(gil)).colunas.filter(c => !c.ativa).map(c => c.id), ['avaliacao', 'alteracoes', 'aprovadas', 'proposta']);
  assert.equal((await gravar(dono, 1, [{ id: 'consultas', nome: 'Entrada' }, ...DE_ORIGEM.slice(1)])).estado, 200); assert.equal((await agir(a, rita, { acao: 'pedir', versao: 4 })).estado, 200);
});
test('banco: o esquema corre outra vez com dados lá dentro', async () => {
  const { m, dono, rita, ver, gravar, agir } = await loja(), id = await consulta(m, rita);
  await gravar(dono, 0, COM_OFICINA); await agir(id, rita, { acao: 'mover', versao: 0, coluna: (await ver(rita)).colunas[5]!.id });
  await (m.db as unknown as { exec: (sql: string) => Promise<unknown> }).exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  assert.equal((await ver(rita)).colunas[5]!.total, 1);
});
