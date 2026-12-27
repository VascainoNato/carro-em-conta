import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { criarApp } from '../src/api.ts';
import { criarFicheiros } from '../src/ficheiros/disco.ts';
import { criarCentral } from '../src/tempoReal/central.ts';
import { carregarConcelhos } from '../src/coletor/concelhos.ts';
import { hashToken } from '../src/hooks/conta.hook.ts';
import { limparExpirados } from '../src/services/sessao.service.ts';
import { criarEnvios } from '../src/services/envio.service.ts';
import type { Correio } from '../src/types/email.types.ts';
import type { Relatorios } from '../src/types/relatorio.types.ts';
import { bd } from './apoio/bd.ts';

const servidores: Server[] = [];
after(() => { for (const s of servidores) s.close(); });

const entrada = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 };
const contas = { operacao: 'comprar', objetivo: 1000, reparacao: 0, preco: 5000, iva: true };

/** Dez Clio parecidos, de 10.000 € a 10.900 €, e duas contas com sessão. */
async function montar() {
  const db = await bd('f');
  await carregarConcelhos(db);
  await db.query(`insert into anuncio (fonte_id, id_externo, url, titulo, marca, modelo, ano, km, preco_inicial, preco_atual, estado, primeira_vez, ultima_vez, verificado_em)
    select f.id, 'a' || i, 'https://x.pt/' || i, 'Renault Clio', 'Renault', 'clio', 2018, 80000 + i * 100, 10000 + i * 100, 10000 + i * 100, 'ativo', now(), now(), now() from fonte f, generate_series(0, 9) i`);
  for (const n of ['ana', 'rui']) await db.query(`with c as (insert into conta (email, nome, rua, codigo_postal, localidade, concelho_codigo, termos_versao, termos_aceites_em)
    values ($1, 'Nome', 'Rua', '4050-262', 'Porto', '1312', '1', now()) returning id) insert into sessao (token_hash, conta_id, expira_em) select $2, id, now() + interval '1 day' from c`, [`${n}@exemplo.pt`, hashToken(n)]);
  const emails: Parameters<Correio['enviar']>[0][] = [], relatorios: Relatorios = { criar: async (id, token) => ({ nome: 'carro.pdf', titulo: 'O preço deste carro', carro: `Clio ${token}`, dados: Buffer.from(id) }) };
  const s = criarApp(db, 'real', { correio: { enviar: async m => { emails.push(m); } }, moradas: { procurar: async () => null }, relatorios, segredo: 's'.repeat(32), siteUrl: 'http://localhost:3100', avisos: criarCentral().avisos, ficheiros: criarFicheiros(tmpdir()), recuperacaoPara: 'e@exemplo.pt', cookieSeguro: false, proxyIndicaIp: false }).listen(0);
  servidores.push(s); await new Promise(r => s.once('listening', r));
  const pedir = async (quem: string, metodo: string, corpo?: unknown, id = '') => {
    const r = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/api/conta/consultas${id && `/${id}`}`, { method: metodo, headers: { cookie: `sessao=${quem}`, 'content-type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    return { estado: r.status, cache: r.headers.get('cache-control'), ...await r.json() as any };
  };
  return { db, pedir, emails };
}

test('consultas: só com sessão, e nunca em cache', async () => {
  const { pedir } = await montar();
  for (const [m, c] of [['GET'], ['POST', { entrada }], ['DELETE']] as const) assert.equal((await pedir('ninguem', m, c)).erro.codigo, 'SEM_SESSAO');
  const r = await pedir('ana', 'GET'); assert.deepEqual(r.dados, []); assert.equal(r.cache, 'no-store');
});
test('guarda o pedido com o resultado calculado no servidor', async () => {
  const { pedir } = await montar();
  const r = await pedir('ana', 'POST', { entrada, mercado: 1, valor: 1, veredicto: { codigo: 'caro', mensagem: 'x' } });
  assert.equal(r.estado, 200);
  const { id, numero, feitaEm, ...resto } = r.dados; assert.ok(id && feitaEm); assert.match(numero, /^TA-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  assert.deepEqual(resto, { nome: null, tipo: 'avaliacao', partilhadaEm: null, entrada, contas: null, mercado: 10450, valor: null, veredicto: { codigo: 'bom-preco', mensagem: 'Bom preço' } });
  assert.deepEqual((await pedir('ana', 'GET')).dados, [r.dados]);
});
test('o lojista guarda também a conta do lucro', async () => {
  const { pedir } = await montar();
  const { dados } = await pedir('ana', 'POST', { entrada: { ...entrada, preco: null }, contas });
  assert.equal(dados.veredicto.codigo, 'compensa'); assert.ok(dados.valor > 5000 && dados.valor < 10450); assert.deepEqual(dados.contas, contas);
  assert.equal((await pedir('ana', 'POST', { entrada: { ...entrada, operacao: 'vender' }, contas: { ...contas, operacao: 'vender', preco: null } })).estado, 400);
});
test('sem carros parecidos não inventa preço', async () => {
  const { pedir } = await montar();
  const { dados } = await pedir('ana', 'POST', { entrada: { ...entrada, modelo: 'outro' }, contas });
  assert.deepEqual([dados.mercado, dados.valor, dados.veredicto], [null, null, null]);
});
test('repetir no mesmo dia atualiza a mesma linha e passa-a para cima', async () => {
  const { db, pedir } = await montar();
  const a = await pedir('ana', 'POST', { entrada }), b = await pedir('ana', 'POST', { entrada: { ...entrada, km: 90000 } });
  await pedir('ana', 'PATCH', { nome: 'Clio do João' }, a.dados.id); await db.query('update anuncio set preco_atual = preco_atual - 2000');
  const c = await pedir('ana', 'POST', { entrada });
  assert.deepEqual([c.dados.id, c.dados.numero, c.dados.nome], [a.dados.id, a.dados.numero, 'Clio do João']); assert.notEqual(b.dados.numero, a.dados.numero); assert.equal(c.dados.mercado, 8450);
  assert.deepEqual((await pedir('ana', 'GET')).dados.map((x: any) => x.id), [a.dados.id, b.dados.id]);
});
test('cada um só vê e cancela as suas', async () => {
  const { pedir } = await montar();
  const { dados } = await pedir('ana', 'POST', { entrada }); await pedir('rui', 'POST', { entrada });
  assert.equal((await pedir('rui', 'DELETE', undefined, dados.id)).estado, 404); assert.equal((await pedir('ana', 'GET')).dados.length, 1);
  assert.equal((await pedir('ana', 'DELETE', undefined, 'abc')).estado, 400);
  await pedir('ana', 'DELETE', undefined, dados.id); assert.equal((await pedir('ana', 'GET')).dados.length, 0);
  assert.equal((await pedir('ana', 'DELETE')).estado, 404, 'cancela-se uma de cada vez'); assert.equal((await pedir('rui', 'GET')).dados.length, 1);
});
test('ficam todas, sem limite de número nem de tempo, e saem com a conta', async () => {
  const { db, pedir } = await montar(), quantas = async () => (await db.query('select count(*)::int n from consulta')).rows[0].n;
  await db.query(`insert into consulta (conta_id, pedido, resultado, chave, feita_em) select id, jsonb_build_object('n', i), '{}', i::text, now() - make_interval(months => i) from conta, generate_series(1, 80) i where email = 'ana@exemplo.pt'`);
  await pedir('ana', 'POST', { entrada }); await limparExpirados(db);
  assert.equal(await quantas(), 81); assert.equal((await pedir('ana', 'GET')).dados.length, 81);
  await db.query('delete from conta'); assert.equal(await quantas(), 0);
});
test('repetir noutro dia cria outra, e a de antes fica com o que se viu', async () => {
  const { db, pedir } = await montar(), a = (await pedir('ana', 'POST', { entrada })).dados;
  await db.query(`update consulta set feita_em = feita_em - interval '1 day', chave = split_part(chave, ':', 1) || ':2020-01-01'`);
  await db.query('update anuncio set preco_atual = preco_atual - 2000');
  const b = (await pedir('ana', 'POST', { entrada })).dados;
  assert.notEqual(b.id, a.id); assert.deepEqual((await pedir('ana', 'GET')).dados.map((c: any) => c.mercado), [8450, 10450]);
});
test('a calculadora guarda uma linha por carro, com as últimas contas', async () => {
  const { pedir } = await montar(), calculo = { perfil: 'particular', operacao: 'comprar', objetivo: 500, reparacao: 0, preco: null, iva: true, desconto: 0.05, mediana: null };
  const guardar = (c: object | null, e = {}) => pedir('ana', 'POST', { tipo: 'calculadora', entrada: { ...entrada, ...e }, contas: c });
  const a = await guardar(calculo);
  assert.deepEqual([a.dados.tipo, a.dados.mercado, a.dados.valor, a.dados.veredicto, a.dados.entrada.preco], ['calculadora', 10450, 9950, null, null]);
  // Outros valores, e até passar a vender, continuam a ser o mesmo resultado.
  const b = await guardar({ ...calculo, operacao: 'vender', objetivo: 9500, mediana: 12000 }, { operacao: 'comprar' });
  assert.equal(b.dados.id, a.dados.id); assert.deepEqual([b.dados.entrada.operacao, b.dados.mercado, b.dados.valor, b.dados.veredicto.codigo], ['vender', 10450, 10000, 'cabe-no-mercado']);
  assert.notEqual((await guardar(null, { km: 90000 })).dados.id, a.dados.id);
  // O mesmo carro em Comprar é outra consulta.
  await pedir('ana', 'POST', { entrada }); assert.deepEqual((await pedir('ana', 'GET')).dados.map((c: any) => c.tipo), ['avaliacao', 'calculadora', 'calculadora']);
  assert.equal((await guardar({ ...calculo, perfil: 'lojista', operacao: 'vender' })).erro.campos[0].campo, 'contas.preco');
  // Sem preço do mercado, só há contas com o valor da pessoa.
  assert.equal((await guardar(calculo, { modelo: 'outro' })).dados.valor, null);
  assert.equal((await guardar({ ...calculo, mediana: 5000 }, { modelo: 'outro' })).dados.valor, 4500);
});
test('a comparação guarda o preço de cada modelo, pela ordem pedida', async () => {
  const { pedir } = await montar(), clio = { marca: 'Renault', modelo: 'clio', ano: 2018 }, outro = { marca: 'Fiat', modelo: '500' };
  const a = await pedir('ana', 'POST', { tipo: 'comparacao', modelos: [clio, outro], resultados: [{ anuncios: 1, mediana: 1 }] });
  assert.deepEqual(a.dados.resultados, [{ anuncios: 10, mediana: 10450 }, { anuncios: 0, mediana: null }]);
  assert.deepEqual(a.dados.modelos[1], { marca: 'Fiat', modelo: '500', ano: null, kmMin: null, kmMax: null, combustivel: null, caixa: null, versao: null });
  const b = await pedir('ana', 'POST', { tipo: 'comparacao', modelos: [{ ...outro, ano: null }, clio] });
  assert.equal(b.dados.id, a.dados.id); assert.equal(b.dados.modelos[0].marca, 'Fiat'); assert.equal(b.dados.resultados[1].mediana, 10450);
  assert.equal((await pedir('ana', 'GET')).dados.length, 1);
  assert.equal((await pedir('ana', 'POST', { tipo: 'comparacao', modelos: [clio, clio, clio, clio] })).estado, 400);
  assert.equal((await pedir('ana', 'POST', { tipo: 'outra' })).erro.codigo, 'PEDIDO_INVALIDO');
});
test('uma consulta guardada antes de haver tipos continua na lista', async () => {
  const { db, pedir } = await montar();
  await pedir('ana', 'POST', { entrada }); await db.query(`update consulta set pedido = pedido - 'tipo'`);
  assert.equal((await pedir('ana', 'GET')).dados[0].tipo, 'avaliacao');
});
test('abrir uma consulta dá o resultado inteiro, como estava nesse dia', async () => {
  const { db, pedir } = await montar();
  const a = (await pedir('ana', 'POST', { entrada: { ...entrada, preco: null }, contas })).dados;
  const calc = (await pedir('ana', 'POST', { tipo: 'calculadora', entrada, contas: null })).dados;
  const comp = (await pedir('ana', 'POST', { tipo: 'comparacao', modelos: [{ marca: 'Renault', modelo: 'clio' }, { marca: 'Fiat', modelo: '500' }] })).dados;
  assert.ok(!('visto' in a)); assert.ok((await pedir('ana', 'GET')).dados.every((c: any) => !('visto' in c)));
  // Os preços mudam e os anúncios saem: o que se viu fica igual.
  await db.query('update anuncio set preco_atual = preco_atual - 2000'); await db.query(`update anuncio set estado = 'encerrado' where id_externo = 'a1'`);
  const ver = async (id: string) => (await pedir('ana', 'GET', undefined, id)).dados;
  const { visto, ...resto } = await ver(a.id);
  assert.deepEqual(resto, a); assert.equal(visto.avaliacao.precos.mercado, 10450); assert.equal(visto.avaliacao.veiculos.length, 10); assert.equal(visto.simulacao.valor, a.valor);
  const c = (await ver(calc.id)).visto; assert.deepEqual([c.simulacao, c.mercado.resumo.anuncios, c.mercado.veiculos.itens.length, c.mercado.evolucao.porAno.length], [null, 10, 10, 1]);
  assert.deepEqual((await ver(comp.id)).visto.modelos.map((m: any) => m.resumo.mediana), [10450, null]);
});
test('ninguém abre a consulta de outra pessoa, e uma antiga diz que não tem o resultado inteiro', async () => {
  const { db, pedir } = await montar(), { id } = (await pedir('ana', 'POST', { entrada })).dados;
  assert.equal((await pedir('rui', 'GET', undefined, id)).erro.codigo, 'NAO_ENCONTRADO'); assert.equal((await pedir('ninguem', 'GET', undefined, id)).erro.codigo, 'SEM_SESSAO');
  assert.equal((await pedir('ana', 'GET', undefined, 'abc')).estado, 400);
  await db.query('update consulta set visto = null'); assert.equal((await pedir('ana', 'GET', undefined, id)).dados.visto, null);
});

const ms = (n: number) => new Promise(r => setTimeout(r, n));
test('cada consulta envia o PDF para o email da conta, e abri-la outra vez não', async () => {
  const { pedir, emails } = await montar();
  const a = (await pedir('ana', 'POST', { entrada, email: 'outra@exemplo.pt' })).dados;
  const b = (await pedir('rui', 'POST', { tipo: 'comparacao', modelos: [{ marca: 'Renault', modelo: 'clio' }, { marca: 'Fiat', modelo: '500' }] })).dados;
  await pedir('ana', 'GET', undefined, a.id); await ms(50);
  assert.deepEqual(emails.map(m => [m.para, m.assunto, m.anexos?.[0]?.nome, m.anexos?.[0]?.dados.toString()]), [['ana@exemplo.pt', 'O preço deste carro: Clio ana', 'carro.pdf', a.id], ['rui@exemplo.pt', 'O preço deste carro: Clio rui', 'carro.pdf', b.id]]);
  assert.equal((await pedir('ana', 'POST', { entrada: { ...entrada, ano: 'x' } })).estado, 400); await pedir('ninguem', 'POST', { entrada }); await ms(50);
  assert.equal(emails.length, 2);
  await pedir('ana', 'POST', { entrada }); await ms(50); assert.equal(emails.length, 3);
});
function envios(falhas: object[] = [], existe = true) {
  const enviados: string[] = [];
  const e = criarEnvios({ pausa: 0.05, repetir: [0.02, 0.02], correio: { enviar: async m => { const f = falhas.shift(); if (f) throw f; enviados.push(m.para); } }, relatorios: { criar: async () => existe ? { nome: 'x.pdf', titulo: 't', carro: 'c', dados: Buffer.from('') } : null } });
  return { enviados, pedir: (id: string, tipo: 'avaliacao' | 'calculadora') => e.pedir({ id, numero: 'TA-7K4M-92QX', tipo }, { id: 'conta', email: 'ana@exemplo.pt' } as Parameters<typeof e.pedir>[1], 't') };
}
test('a calculadora espera que a pessoa pare e envia um só PDF', async () => {
  const { enviados, pedir } = envios();
  for (let i = 0; i < 4; i++) { pedir('a', 'calculadora'); await ms(10); }
  assert.equal(enviados.length, 0); await ms(120); assert.equal(enviados.length, 1);
});
test('uma falha passageira repete-se; um endereço recusado ou uma consulta apagada não', async t => {
  t.mock.method(console, 'error', () => {});
  const passa = envios([{ code: 'ETIMEDOUT' }, { code: 'ETIMEDOUT' }]); passa.pedir('a', 'avaliacao');
  const sempre = envios([1, 2, 3, 4].map(() => ({ code: 'ETIMEDOUT' }))); sempre.pedir('a', 'avaliacao');
  const recusa = envios([{ code: 'EENVELOPE', responseCode: 550 }]); recusa.pedir('a', 'avaliacao');
  const apagada = envios([], false); apagada.pedir('a', 'avaliacao');
  await ms(200); assert.deepEqual([passa, sempre, recusa, apagada].map(x => x.enviados.length), [1, 0, 0, 0]);
});
test('há um limite de PDF por hora para cada conta', async t => {
  t.mock.method(console, 'error', () => {});
  const { enviados, pedir } = envios(); for (let i = 0; i < 65; i++) pedir(`c${i}`, 'avaliacao');
  await ms(100); assert.equal(enviados.length, 60);
});
test('partilhar marca a consulta uma vez, só na própria conta, e repetir não a desmarca', async () => {
  const { pedir } = await montar(), { id } = (await pedir('ana', 'POST', { entrada })).dados;
  assert.equal((await pedir('rui', 'POST', undefined, `${id}/partilha`)).erro.codigo, 'NAO_ENCONTRADO');
  assert.equal((await pedir('ninguem', 'POST', undefined, `${id}/partilha`)).erro.codigo, 'SEM_SESSAO');
  assert.equal((await pedir('ana', 'GET')).dados[0].partilhadaEm, null);
  const a = (await pedir('ana', 'POST', undefined, `${id}/partilha`)).dados, b = (await pedir('ana', 'POST', undefined, `${id}/partilha`)).dados;
  assert.ok(a.partilhadaEm); assert.deepEqual(b, a);
  assert.equal((await pedir('ana', 'POST', { entrada })).dados.partilhadaEm, a.partilhadaEm);
});
test('renomear: só quem a fez, com limite, e vazio volta ao nome do carro', async () => {
  const { pedir } = await montar(), { id } = (await pedir('ana', 'POST', { entrada })).dados, dar = async (quem: string, nome: unknown) => pedir(quem, 'PATCH', { nome }, id);
  assert.equal((await dar('ana', '  Clio do João ')).dados.nome, 'Clio do João'); assert.equal((await pedir('ana', 'GET', undefined, id)).dados.nome, 'Clio do João');
  assert.equal((await dar('ana', 'x'.repeat(61))).erro.campos[0].campo, 'nome'); assert.equal((await dar('ana', undefined)).estado, 400);
  assert.equal((await dar('rui', 'Meu')).estado, 404); assert.equal((await dar('ninguem', 'Meu')).estado, 401);
  assert.equal((await pedir('ana', 'GET')).dados[0].nome, 'Clio do João'); assert.equal((await dar('ana', '  ')).dados.nome, null);
});
test('procurar pelo número: com ou sem traços, só quem a pode abrir', async () => {
  const { pedir } = await montar(), { id, numero } = (await pedir('ana', 'POST', { entrada })).dados, por = (quem: string, n: string) => pedir(quem, 'GET', undefined, `numero/${encodeURIComponent(n)}`);
  for (const n of [numero, numero.toLowerCase().replaceAll('-', ''), numero.replaceAll('-', ' ')]) assert.equal((await por('ana', n)).dados.id, id);
  assert.ok(!('visto' in (await por('ana', numero)).dados));
  const alheia = await por('rui', numero), falsa = await por('rui', 'TA-2222-2222');
  assert.deepEqual([alheia.estado, alheia.erro.codigo, alheia.erro.mensagem], [falsa.estado, falsa.erro.codigo, falsa.erro.mensagem]); assert.equal(alheia.estado, 404);
  assert.equal((await por('ana', 'TA-0000-IIII')).estado, 400); assert.equal((await por('ninguem', numero)).estado, 401);
});
test('se o número sorteado já existir, tenta outro', async () => {
  const { db, pedir } = await montar(), a = (await pedir('ana', 'POST', { entrada })).dados;
  await db.query('create sequence vez'); await db.query(`create or replace function numero_consulta() returns text language sql volatile as $$ select case when nextval('vez') = 1 then '${a.numero}' else 'TA-2222-2222' end $$`);
  assert.equal((await pedir('rui', 'POST', { entrada })).dados.numero, 'TA-2222-2222');
});
test('cancelar: sai da lista e não abre, fica nas canceladas sem preços, e reativar devolve-a igual', async () => {
  const { db, pedir } = await montar(), a = (await pedir('ana', 'POST', { entrada: { ...entrada, preco: 9876 } })).dados, canceladas = async (quem = 'ana') => (await pedir(quem, 'GET', undefined, '?estado=canceladas')).dados;
  await pedir('ana', 'DELETE', undefined, a.id); assert.deepEqual((await pedir('ana', 'GET')).dados, []);
  const { canceladaEm, ...cancelada } = (await canceladas())[0]; assert.ok(canceladaEm);
  assert.deepEqual(cancelada, { id: a.id, numero: a.numero, nome: null, tipo: 'avaliacao', operacao: 'comprar', carros: [{ marca: 'Renault', modelo: 'clio', ano: 2018 }], feitaEm: a.feitaEm });
  assert.doesNotMatch(JSON.stringify(await canceladas()), /9876|10450|veredicto/); assert.deepEqual(await canceladas('rui'), []);
  assert.deepEqual([(await pedir('ana', 'GET', undefined, a.id)).erro.codigo, (await pedir('rui', 'GET', undefined, a.id)).erro.codigo], ['CONSULTA_CANCELADA', 'NAO_ENCONTRADO']);
  for (const [m, c, onde] of [['PATCH', { nome: 'x' }, ''], ['POST', undefined, '/partilha'], ['GET', undefined, '/acessos']] as const) assert.equal((await pedir('ana', m, c, a.id + onde)).estado, 404, m);
  assert.equal((await pedir('ana', 'DELETE', undefined, a.id)).estado, 200, 'cancelar novamente não é um erro');
  assert.equal((await pedir('rui', 'POST', undefined, `${a.id}/reativar`)).estado, 404);
  const volta = (await pedir('ana', 'POST', undefined, `${a.id}/reativar`)).dados; assert.deepEqual(volta, a); assert.deepEqual(await canceladas(), []);
  // Sem outra igual pelo meio, repetir continua a ser a mesma consulta.
  assert.equal((await pedir('ana', 'POST', { entrada: { ...entrada, preco: 9876 } })).dados.numero, a.numero);
  await pedir('ana', 'DELETE', undefined, a.id); assert.equal((await canceladas()).length, 1); assert.equal((await db.query('select 1 from consulta')).rows.length, 1);
});
test('repetir uma consulta cancelada cria outra, com outro número, e as duas podem ficar ativas', async () => {
  const { pedir } = await montar(), a = (await pedir('ana', 'POST', { entrada })).dados;
  await pedir('ana', 'DELETE', undefined, a.id); const b = (await pedir('ana', 'POST', { entrada })).dados;
  assert.notEqual(b.numero, a.numero); assert.equal((await pedir('ana', 'POST', undefined, `${a.id}/reativar`)).estado, 200);
  assert.equal((await pedir('ana', 'GET')).dados.length, 2); assert.equal((await pedir('ana', 'POST', { entrada })).dados.id, b.id);
  for (const id of [a.id, b.id]) { await pedir('ana', 'DELETE', undefined, id); assert.equal((await pedir('ana', 'POST', undefined, `${id}/reativar`)).estado, 200); }
});
