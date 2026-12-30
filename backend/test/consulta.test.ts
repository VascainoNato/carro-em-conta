import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { criarApp } from '../src/api.ts';
import { criarFicheiros } from '../src/ficheiros/disco.ts';
import { criarCentral } from '../src/tempoReal/central.ts';
import { carregarConcelhos } from '../src/coletor/concelhos.ts';
import { semContas } from '../src/hooks/consulta.hook.ts';
import { hashToken } from '../src/hooks/conta.hook.ts';
import { limparExpirados } from '../src/services/sessao.service.ts';
import type { Consulta } from '../src/types/consulta.types.ts';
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
  const naFila: Pick<Consulta, 'id' | 'tipo'>[] = [], fila = { falha: false, abrir: async () => async (_db: unknown, c: Pick<Consulta, 'id' | 'tipo'>) => { if (fila.falha) throw new Error('sem fila'); naFila.push(c); }, abrirEmails: async () => async () => {}, abrirAvisos: async () => async () => {} };
  const s = criarApp(db, 'real', { correio: { enviar: async () => {} }, moradas: { procurar: async () => null, centroDe: async () => null }, relatorios: { proposta: async () => null, criar: async () => null }, fila, segredo: 's'.repeat(32), siteUrl: 'http://localhost:3100', avisos: criarCentral().avisos, ficheiros: criarFicheiros(tmpdir()), recuperacaoPara: 'e@exemplo.pt', stockPara: 'stock@exemplo.pt', partilhaStands: false, cookieSeguro: false, proxyIndicaIp: false }).listen(0);
  servidores.push(s); await new Promise(r => s.once('listening', r));
  const pedir = async (quem: string, metodo: string, corpo?: unknown, id = '') => {
    const r = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/api/conta/consultas${id && `/${id}`}`, { method: metodo, headers: { cookie: `sessao=${quem}`, 'content-type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    return { estado: r.status, cache: r.headers.get('cache-control'), ...await r.json() as any };
  };
  return { db, pedir, naFila, fila };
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
  assert.equal(await quantas(), 81); assert.equal((await pedir('ana', 'GET')).meta.total, 81);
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

test('a consulta e o pedido do PDF gravam-se juntos, e abri-la outra vez não pede outro', async t => {
  t.mock.method(console, 'error', () => {});
  const { db, pedir, naFila, fila } = await montar();
  const a = (await pedir('ana', 'POST', { entrada })).dados; await pedir('ana', 'GET', undefined, a.id);
  assert.deepEqual(naFila.map(c => c.id), [a.id]);
  assert.equal((await pedir('ana', 'POST', { entrada: { ...entrada, ano: 'x' } })).estado, 400); await pedir('ninguem', 'POST', { entrada }); assert.equal(naFila.length, 1);
  fila.falha = true; assert.equal((await pedir('ana', 'POST', { entrada: { ...entrada, km: 1 } })).estado, 500);
  assert.equal((await db.query('select 1 from consulta')).rows.length, 1, 'sem fila, a consulta também não fica');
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

/** 25 consultas da ana, uma por dia: 10 compras boas, 5 compras más, 6 vendas médias e 4 comparações. */
async function comMuitas() {
  const m = await montar();
  await m.db.query(`insert into consulta (conta_id, pedido, resultado, chave, feita_em, partilhada_em) select c.id,
      case when i <= 21 then jsonb_build_object('tipo', 'avaliacao', 'entrada', jsonb_build_object('operacao', case when i <= 15 then 'comprar' else 'vender' end, 'marca', case when i <= 10 then 'Citroën' else 'Fiat' end, 'modelo', case when i <= 10 then 'c3' else '500' end, 'ano', 2000 + i, 'km', 1000 * i))
        else jsonb_build_object('tipo', 'comparacao', 'modelos', '[{"marca": "BMW", "modelo": "serie 3 320d", "ano": null}, {"marca": "Audi", "modelo": "a4", "ano": 2019}]'::jsonb) end,
      case when i <= 21 then jsonb_build_object('mercado', 5000 + i, 'veredicto', jsonb_build_object('codigo', case when i <= 10 then 'bom-preco' when i <= 15 then 'caro' else 'apertado' end, 'mensagem', 'x')) else '{"resultados": [{"mediana": 15500}, {"mediana": null}]}' end,
      i::text, now() - make_interval(days => i), case when i % 5 = 0 then now() end
    from conta c, generate_series(1, 25) i where c.email = 'ana@exemplo.pt'`);
  return { ...m, ver: async (q = '', quem = 'ana') => pedir(m, quem, q) };
}
const pedir = (m: Awaited<ReturnType<typeof montar>>, quem: string, q: string) => m.pedir(quem, 'GET', undefined, q);

test('páginas: sem repetidos nem faltas, mesmo com datas iguais, e só com os tamanhos previstos', async () => {
  const { db, ver } = await comMuitas(); await db.query('update consulta set feita_em = now()');
  const ids: string[] = [];
  for (let p = 1; p <= 3; p++) { const r = await ver(`?pagina=${p}&porPagina=10`); assert.deepEqual(r.meta, { total: 25, pagina: p, paginas: 3 }); ids.push(...r.dados.map((c: any) => c.id)); }
  assert.equal(ids.length, 25); assert.equal(new Set(ids).size, 25);
  assert.equal((await ver()).dados.length, 20); assert.equal((await ver('?porPagina=50')).dados.length, 25);
  assert.deepEqual([(await ver('?pagina=9')).dados, (await ver('?pagina=9')).meta.total], [[], 25]);
  for (const q of ['?porPagina=7', '?porPagina=100', '?porPagina=1000', '?porPagina=x', '?pagina=0', '?pagina=1.5', '?tipo=x', '?ver=x']) assert.equal((await ver(q)).estado, 400, q);
  assert.deepEqual((await ver('', 'rui')).meta, { total: 0, pagina: 1, paginas: 1 });
});
test('filtros e contagens: a lista filtrada bate certo com o resumo, e cada um só conta as suas', async () => {
  const { pedir: p, ver } = await comMuitas(), r = (await ver('resumo')).dados;
  assert.deepEqual([r.total, r.canceladas], [25, 0]); assert.deepEqual(Object.fromEntries(r.tipos.map((t: any) => [t.tipo, t.total])), { comprar: 15, vender: 6, comparar: 4 });
  for (const t of r.tipos) for (const v of ['boas', 'medias', 'mas', 'sem-avaliacao', 'partilhadas', 'por-partilhar', 'semana']) assert.equal((await ver(`?tipo=${t.tipo}&ver=${v}`)).meta.total, t[v], `${t.tipo} ${v}`);
  assert.equal((await ver('?ver=boas')).meta.total, 10); assert.equal((await ver('?ver=semana')).meta.total, 6); assert.equal((await ver('?ver=partilhadas')).meta.total, 5);
  assert.equal(r.carros.length, 20 - 0); assert.deepEqual(r.carros[0], { marca: 'Citroën', modelo: 'c3', ano: 2001 });
  await p('ana', 'DELETE', undefined, (await ver()).dados[0].id); const d = (await ver('resumo')).dados; assert.deepEqual([d.total, d.canceladas], [24, 1]);
  assert.deepEqual((await ver('?estado=canceladas')).meta, { total: 1, pagina: 1, paginas: 1 }); assert.deepEqual((await ver('resumo', 'rui')).dados, { total: 0, canceladas: 0, tipos: [], carros: [] });
  assert.equal((await ver('resumo', 'ninguem')).estado, 401); assert.equal((await ver('pesquisa?q=fiat', 'ninguem')).estado, 401);
});
test('filtros avançados: nome, carro, data, ano, km, preços e resultado, sozinhos e juntos', async () => {
  const m = await comMuitas(), { db, pedir: p, ver } = m, n = async (q: string, quem = 'ana') => { const r = await ver(`?${q}`, quem); return r.meta?.total ?? r.estado; };
  // Compras do i 1 ao 15 (Citroën C3 até ao 10), vendas do 16 ao 21, comparações do 22 ao 25. Ano 2000 + i, km 1000 * i, mercado 5000 + i.
  assert.deepEqual([await n('veiculo=citroen'), await n('veiculo=CITRO%C3%8BN c3'), await n('veiculo=audi'), await n('veiculo=320d bmw'), await n('veiculo=itroen'), await n('veiculo=2003'), await n('veiculo=%3F%3F')], [10, 10, 4, 4, 0, 0, 0]);
  assert.deepEqual([await n('kmMin=5000&kmMax=7000'), await n('kmMin=20000'), await n('kmMax=0')], [3, 2, 0]);
  assert.deepEqual([await n('anoMin=2019&anoMax=2019'), await n('anoMin=2021'), await n('anoMax=2002')], [1 + 4, 1, 2], 'numa comparação basta um dos carros');
  assert.deepEqual([await n('valorMin=5001&valorMax=5003'), await n('valorMin=15500&valorMax=15500'), await n('precoMin=0')], [3, 4, 0]);
  assert.deepEqual([await n('resultado=bom-preco'), await n('resultado=caro'), await n('resultado=apertado'), await n('resultado=sem-avaliacao'), await n('resultado=dificil')], [10, 5, 6, 4, 0]);
  assert.deepEqual([await n('veiculo=fiat&tipo=vender&kmMax=18000'), await n('veiculo=fiat&ver=mas&anoMin=2014'), await n('veiculo=fiat', 'rui')], [3, 2, 0]);
  // O dia é o de Portugal: no verão, 23:30 UTC já é o dia seguinte.
  await db.query(`update consulta set feita_em = '2026-07-01T23:30:00Z' where km = 1000`);
  assert.deepEqual([await n('dataMin=2026-07-02&dataMax=2026-07-02'), await n('dataMin=2026-07-01&dataMax=2026-07-01')], [1, 0]);
  const { id, numero } = (await ver('?kmMin=2000&kmMax=2000')).dados[0]; await p('ana', 'PATCH', { nome: 'Carro da Conceição' }, id);
  assert.deepEqual([await n('nome=conceicao'), await n(`nome=${numero}`), await n('nome=citroen'), await n("nome=' or 1=1 --")], [1, 1, 0, 0]);
  for (const q of ['kmMin=2&kmMax=1', 'dataMin=2026-02-02&dataMax=2026-02-01', 'dataMin=2026-02-30', 'dataMin=ontem', 'anoMin=20', 'kmMin=x', 'precoMin=-1', 'resultado=x', `nome=${'x'.repeat(61)}`]) assert.equal(await n(q), 400, q);
  assert.deepEqual((await ver('?kmMin=2&kmMax=1')).erro.campos, [{ campo: 'kmMax', mensagem: 'Tem de ser igual ou maior do que o primeiro.' }]);
  // As contagens seguem os mesmos filtros.
  const r = (await ver('resumo?veiculo=fiat')).dados; assert.deepEqual([r.total, Object.fromEntries(r.tipos.map((t: any) => [t.tipo, t.total]))], [11, { comprar: 5, vender: 6 }]);
  for (const t of r.tipos) for (const v of ['boas', 'medias', 'mas', 'partilhadas']) assert.equal(await n(`veiculo=fiat&tipo=${t.tipo}&ver=${v}`), t[v]);
  assert.equal((await ver('resumo?kmMin=2&kmMax=1')).estado, 400);
});
test('filtro por preço: é o das contas quando as há, e o resultado é o que a lista mostra', async () => {
  const m = await montar(), n = async (q: string) => (await pedir(m, 'ana', `?${q}`)).meta.total;
  await m.db.query(`insert into consulta (conta_id, pedido, resultado, chave) select id, '{"entrada": {"km": 1, "preco": 9000}, "contas": {"preco": 7000}}'::jsonb, '{"mercado": 10000, "valor": 8000}'::jsonb, 'a' from conta where email = 'ana@exemplo.pt'
    union all select id, '{"entrada": {"km": 1, "preco": 9000}, "contas": null}'::jsonb, '{"mercado": 10000, "valor": null}'::jsonb, 'b' from conta where email = 'ana@exemplo.pt'`);
  assert.deepEqual([await n('precoMin=7000&precoMax=7000'), await n('precoMin=9000'), await n('valorMax=8000'), await n('valorMin=10000'), await n('valorMin=8000')], [1, 1, 1, 1, 2]);
});
test('todos os códigos de resposta têm uma escolha na lista', async () => {
  const { db, ver } = await montar().then(m => ({ ...m, ver: (q: string) => pedir(m, 'ana', q) }));
  const codigos = { boas: ['bom-preco', 'cabe-no-mercado', 'compensa'], medias: ['preco-normal', 'apertado', 'so-se-baixar'], mas: ['caro', 'acima-do-limite', 'dificil'] };
  await db.query(`insert into consulta (conta_id, pedido, resultado, chave) select id, '{}', jsonb_build_object('veredicto', jsonb_build_object('codigo', x)), x from conta, unnest($1::text[]) x where email = 'ana@exemplo.pt'`, [Object.values(codigos).flat()]);
  for (const [v, c] of Object.entries(codigos)) assert.equal((await ver(`?ver=${v}`)).meta.total, c.length, v);
  assert.equal((await ver('?ver=sem-avaliacao')).meta.total, 0);
});
test('pesquisa: por carro, ano, tipo, preço, número e nome, sem acentos, e só nas próprias ativas', async () => {
  const { pedir: p, ver } = await comMuitas(), q = async (t: string, quem = 'ana') => (await ver(`pesquisa?q=${encodeURIComponent(t)}`, quem)).meta.total;
  assert.deepEqual([await q('citroen'), await q('CITROËN c3'), await q('cit 2003'), await q('fiat 500'), await q('venda fiat'), await q('320d'), await q('15500'), await q('5012')], [10, 10, 1, 11, 6, 4, 4, 1]);
  assert.deepEqual([await q('itroen'), await q('citroen fiat'), await q('%'), await q('_'), await q("' or 1=1 --"), await q('fiat', 'rui')], [0, 0, 0, 0, 0, 0]);
  const { id, numero } = (await ver()).dados[0]; assert.equal(await q(numero.toLowerCase()), 1); assert.equal(await q(numero.replaceAll('-', '').slice(0, 7)), 1);
  await p('ana', 'PATCH', { nome: 'Carro da Conceição' }, id); assert.equal(await q('conceicao'), 1); await p('ana', 'PATCH', { nome: '' }, id); assert.equal(await q('conceicao'), 0);
  assert.equal((await ver('pesquisa')).dados.length, 5); assert.equal((await ver('pesquisa?q=fiat')).dados.length, 11); assert.equal((await ver(`pesquisa?q=${'x'.repeat(101)}`)).estado, 400);
  await p('ana', 'DELETE', undefined, id); assert.equal(await q(numero), 0);
});
test('ao abrir, diz se é da própria pessoa', async () => {
  const { pedir: p } = await montar(), { id } = (await p('ana', 'POST', { entrada })).dados;
  assert.deepEqual((await p('ana', 'GET', undefined, id)).meta, { propria: true });
});
test('intervalos: ficam no pedido, contam na resposta e cada um é uma consulta', async () => {
  const { pedir } = await montar(), aberto = { operacao: 'vender', marca: 'Renault', modelo: null, ano: null, anoMin: 2017, anoMax: 2019, km: null, kmMax: 100000, combustivel: null, caixa: null, preco: null, precoMin: 12000, reparacao: 0 };
  const a = (await pedir('ana', 'POST', { entrada: { ...aberto, precoMax: null } })).dados;
  assert.deepEqual([a.entrada, a.mercado, a.veredicto], [aberto, 10450, { codigo: 'dificil', mensagem: 'O seu intervalo está acima do mercado' }]);
  const n = async (q: string) => (await pedir('ana', 'GET', undefined, `?${q}`)).meta.total;
  assert.deepEqual([await n('anoMin=2019'), await n('anoMin=2020'), await n('kmMin=90000'), await n('kmMin=100001'), await n('precoMin=20000'), await n('precoMax=11000'), await n('veiculo=renault')], [1, 0, 1, 0, 1, 0, 1]);
  assert.equal((await pedir('ana', 'GET', undefined, 'pesquisa?q=todos os modelos')).dados.length, 1);
  assert.deepEqual((await pedir('ana', 'GET', undefined, 'resumo')).dados.carros, [], 'sem modelo não há um carro para sugerir');
  await pedir('ana', 'DELETE', undefined, a.id);
  assert.deepEqual((await pedir('ana', 'GET', undefined, '?estado=canceladas')).dados[0].carros, [{ marca: 'Renault', modelo: null, ano: null, anoMin: 2017, anoMax: 2019 }]);
  const calculo = async (x: object) => (await pedir('ana', 'POST', { tipo: 'calculadora', entrada: { ...aberto, ...x }, contas: null })).dados;
  const c = await calculo({}), d = await calculo({ anoMin: 2016 }); assert.notEqual(c.id, d.id); assert.ok(!('precoMin' in c.entrada));
  assert.equal((await pedir('ana', 'GET', undefined, d.id)).dados.visto.mercado.resumo.anuncios, 10);
  const r = await pedir('ana', 'POST', { tipo: 'comparacao', modelos: [{ marca: 'Renault', modelo: null, anoMin: 2017 }, { marca: 'Renault', modelo: 'clio', km: 81000 }] });
  assert.deepEqual(r.dados.resultados, [{ anuncios: 10, mediana: 10450 }, { anuncios: 10, mediana: 10450 }]); assert.equal(await n('tipo=comparar&anoMin=2030'), 1);
});
test('sem contas, também não se vê o intervalo de preço que a pessoa pretende', () => {
  const c = { tipo: 'avaliacao', entrada: { ...entrada, preco: null, precoMin: 1, precoMax: 2 }, contas: null, visto: { avaliacao: { intervalo: { codigo: 'dificil' } }, simulacao: null } } as any;
  const s = semContas(c) as any; assert.deepEqual([s.entrada.precoMin, s.entrada.precoMax, s.visto.avaliacao.intervalo], [undefined, undefined, null]); assert.equal(c.entrada.precoMin, 1);
});
