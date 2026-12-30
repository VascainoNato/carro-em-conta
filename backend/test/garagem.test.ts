import test from 'node:test';
import assert from 'node:assert/strict';
import { guardar, registarFonte } from '../src/coletor/comparar.ts';
import { hoje, somarDias } from '../src/config/datas.ts';
import { lerFicheiroStock } from '../src/hooks/anexo.hook.ts';
import { lerCsvStock, lerData, lerNumero } from '../src/hooks/stock.hook.ts';
import { carregarNaGaragem, tratarGaragens } from '../src/services/garagem.service.ts';
import { mudouMuito } from '../src/hooks/garagem.hook.ts';
import { criarEnvioAviso } from '../src/services/notificacao.service.ts';
import { marcarEnvio } from '../src/services/stock.service.ts';
import { catalogo } from '../src/services/avaliacao.service.ts';
import { refazerCatalogo } from '../src/models/catalogo.model.ts';
import type { AnuncioLido } from '../src/types/anuncio.types.ts';
import { comContas, SEM_FILA } from './apoio/contas.ts';

const an = (id: number, preco: number): AnuncioLido => ({ idExterno: String(id), url: 'https://x.pt', titulo: 'Mini Cooper 1.6', preco, ano: 2009, km: 200_000 + id * 1000, combustivel: 'gasolina', caixa: 'manual', marca: 'Mini', modelo: 'cooper' });
const nove = (mais = 0) => Array.from({ length: 9 }, (_, i) => an(i, 6000 + i * 250 + mais));
/** O preço de mercado do Cooper de 2009 é 7000 €. */
async function montar() {
  const m = await comContas();
  await registarFonte(m.db, 'a', 'teste');
  const mercado = async (mais = 0) => { await guardar(m.db, 'a', { anuncios: nove(mais), completa: true, nota: null }, hoje()); };
  await mercado();
  const pedidos: number[] = [], ctx = { db: m.db, avisos: { enviar: () => {} }, fila: { ...SEM_FILA, abrirAvisos: async () => async (_: unknown, n: number) => { pedidos.push(n); } } };
  const sino = async (c: { cookie: string }) => (await m.pedir('GET', '/notificacoes', undefined, c.cookie)).json.dados as any[];
  return { ...m, mercado, ctx, pedidos, sino };
}
const cooper = { marca: 'mini', modelo: 'cooper', ano: 2009, km: 206_000 }, ha = (dias: number) => somarDias(hoje(), -dias);
const loja = { entradaEm: ha(0), precoCompra: 5000, despesas: 300, objetivo: 500, custoDia: 5 };

test('um particular guarda, vê, muda e remove os carros dele, e mais ninguém os vê', async () => {
  const m = await montar(), ana = await m.conta('ana'), rui = await m.conta('rui');
  assert.equal((await m.pedir('GET', '/garagem')).estado, 401);
  const r = await m.pedir('POST', '/garagem', { ...cooper, aviso: 'mensal', loja }, ana.cookie), v = r.json.dados;
  assert.equal(r.estado, 200, JSON.stringify(r.json)); assert.deepEqual([v.atual, v.loja, v.contas, v.valores.length], [{ dia: hoje(), mercado: 7000 }, null, null, 1], 'os dados de loja não são para um particular');
  assert.ok(!('marco' in v) && !('avisado' in v));
  for (const [metodo, corpo] of [['GET'], ['PUT', cooper], ['DELETE']] as const) assert.equal((await m.pedir(metodo, `/garagem/${v.id}`, corpo, rui.cookie)).estado, 404);
  assert.deepEqual((await m.pedir('GET', '/garagem', undefined, rui.cookie)).json.dados, []);
  // Outro carro começa outra linha de valores; sem carros semelhantes, não há preço.
  const outro = (await m.pedir('PUT', `/garagem/${v.id}`, { ...cooper, ano: 1990 }, ana.cookie)).json.dados;
  assert.deepEqual([outro.atual, outro.valores.map((x: any) => x.mercado), outro.medidoEm], [null, [null], hoje()]);
  const { meta } = (await m.pedir('GET', '/garagem', undefined, ana.cookie)).json; assert.deepEqual(meta, { total: 1, pagina: 1, paginas: 1, resumo: { total: 1, maximo: 10, valor: 0, comValor: 0, loja: null } });
  assert.equal((await m.pedir('GET', '/garagem/stock', undefined, ana.cookie)).estado, 403);
  assert.equal((await m.pedir('DELETE', `/garagem/${v.id}`, undefined, ana.cookie)).estado, 200); assert.equal((await m.db.query('select count(*)::int n from viatura_valor')).rows[0].n, 0);
  for (let i = 0; i < 10; i++) await m.pedir('POST', '/garagem', cooper, ana.cookie);
  assert.equal((await m.pedir('POST', '/garagem', cooper, ana.cookie)).json.erro.codigo, 'LIMITE_ATINGIDO');
});
test('um intervalo de anos serve de ano, na lista, no preço e nos avisos', async () => {
  const m = await montar(), dono = await m.lojista('dono'), corpo = (p: object) => ({ ...cooper, ano: null, aviso: 'semanal', loja, ...p }), criar = (p: object) => m.pedir('POST', '/garagem', corpo(p), dono.cookie);
  const v = (await criar({ anoMin: 2008, anoMax: 2010 })).json.dados; assert.deepEqual([v.ano, v.anoMin, v.anoMax, v.atual?.mercado], [null, 2008, 2010, 7000]);
  for (const mau of [{}, { anoMin: 2010, anoMax: 2008 }, { ano: 2009, anoMin: 2008 }, { anoMin: 1900 }]) assert.equal((await criar(mau)).estado, 400, JSON.stringify(mau));
  const mudar = async (p: object) => (await m.pedir('PUT', `/garagem/${v.id}`, corpo(p), dono.cookie)).json.dados;
  await m.db.query('update viatura_valor set dia = dia - 1'); assert.equal((await mudar({ anoMin: 2008, anoMax: 2010 })).valores[0].dia, ha(1), 'o mesmo intervalo é o mesmo carro');
  const aberto = await mudar({ anoMin: 2008, anoMax: null }); assert.deepEqual([aberto.anoMin, 'anoMax' in aberto, aberto.valores.map((x: any) => x.dia)], [2008, false, [hoje()]]);
  await m.db.query('update viatura set proximo_aviso = current_date - 1'); await tratarGaragens(m.ctx); assert.equal((await m.sino(dono))[0].dados.carros[0].carro, 'mini Cooper desde 2008');
  const certo = await mudar({ ano: 2009 }); assert.deepEqual([certo.ano, 'anoMin' in certo], [2009, false]);
});
test('o que o stand não sabe fica por saber, e não a zero', async () => {
  const m = await montar(), dono = await m.lojista('dono'), abrir = async (l: object) => (await m.pedir('POST', '/garagem', { ...cooper, loja: { entradaEm: ha(60), precoCompra: 5000, objetivo: 500, ...l } }, dono.cookie)).json.dados;
  const v = await abrir({ despesas: null, custoDia: null }); assert.deepEqual([v.loja.despesas, v.loja.custoDia, v.contas.custoParado], [null, null, 0]);
  const zero = await abrir({ despesas: 0, custoDia: 0 }); assert.deepEqual([zero.loja.despesas, zero.loja.custoDia], [0, 0]); assert.deepEqual(v.contas, zero.contas, 'as contas fazem-se sem eles');
  const { loja: l } = await abrir({}); assert.deepEqual([l.despesas, l.custoDia], [null, null]);
});
test('na loja, o vendedor vê e só quem gere muda; as contas juntam o custo de estar parado', async () => {
  const m = await montar(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), gil = await m.gerente('gil', dono), outra = await m.lojista('outra');
  assert.equal((await m.pedir('POST', '/garagem', { ...cooper, loja }, rita.cookie)).estado, 403); assert.equal((await m.pedir('POST', '/garagem', cooper, dono.cookie)).json.erro.campos[0].campo, 'loja.entradaEm');
  assert.equal((await m.pedir('POST', '/garagem', { ...cooper, loja: { ...loja, entradaEm: somarDias(hoje(), 1) } }, dono.cookie)).estado, 400);
  const id = (await m.pedir('POST', '/garagem', { ...cooper, loja: { ...loja, entradaEm: ha(60) } }, gil.cookie)).json.dados.id, ver = async (c: { cookie: string }) => (await m.pedir('GET', `/garagem/${id}`, undefined, c.cookie));
  // Venda esperada: 7000 menos 5% = 6650. Lucro: 1650 / 1,23 - 300 = 1041. Parado: 60 dias a 5 €.
  assert.deepEqual((await ver(rita)).json.dados.contas, { dias: 60, fase: 2, custoParado: 300, desvalorizacao: null, precoComLucro: 6687, lucroEntrada: 1041, lucroHoje: 741, lucroPerdido: 300 });
  assert.equal((await ver(outra)).estado, 404); assert.equal((await m.pedir('DELETE', `/garagem/${id}`, undefined, rita.cookie)).estado, 403);
  // O mercado desceu desde o primeiro valor.
  await m.db.query(`insert into viatura_valor (viatura_id, dia, mercado, anuncios) values ($1, $2, 7500, 9)`, [id, ha(30)]);
  const { contas } = (await ver(dono)).json.dados; assert.deepEqual([contas.desvalorizacao, contas.lucroEntrada, contas.lucroPerdido], [500, 1428, 687]);
  await m.pedir('POST', '/garagem', { ...cooper, loja: { entradaEm: ha(5) } }, dono.cookie);
  const lista = async (q: string) => (await m.pedir('GET', `/garagem${q}`, undefined, dono.cookie)).json;
  const { meta, dados } = await lista('?ordem=parados'); assert.deepEqual(dados.map((c: any) => c.contas.dias), [60, 5]); assert.deepEqual(meta.resumo.loja, { fases: [1, 0, 1, 0], custoParado: 300, lucroPerdido: 687, comLucro: 1 }); assert.equal(meta.resumo.valor, 14000);
  assert.deepEqual((await lista('?dias=30')).dados.map((c: any) => c.id), [id]); assert.equal((await lista('?dias=45')).sucesso, false);
});
test('guardar uma consulta leva o preço desse dia e as contas, e não repete o carro', async () => {
  const m = await montar(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), ana = await m.conta('ana');
  const entrada = { operacao: 'comprar', ...cooper, combustivel: null, caixa: null, preco: null, reparacao: 0 }, contas = { operacao: 'comprar', objetivo: 10, objetivoEm: 'percentagem', reparacao: 250, preco: 4800, iva: true };
  const consultar = async (c: { cookie: string }, corpo: object) => (await m.pedir('POST', '/conta/consultas', corpo, c.cookie)).json.dados.id as string;
  const id = await consultar(rita, { entrada, contas }); await m.db.query(`update consulta set feita_em = feita_em - interval '10 days'`); await m.mercado(-500);
  assert.equal((await m.pedir('POST', '/garagem/consultas', { consulta: id }, rita.cookie)).estado, 403); assert.equal((await m.pedir('POST', '/garagem/consultas', { consulta: id }, ana.cookie)).estado, 404);
  const v = (await m.pedir('POST', '/garagem/consultas', { consulta: id }, dono.cookie)).json.dados;
  assert.deepEqual([v.primeiro, v.atual, v.consulta], [{ dia: ha(10), mercado: 7000 }, { dia: hoje(), mercado: 6500 }, id]);
  assert.deepEqual([v.loja.precoCompra, v.loja.despesas, v.loja.objetivo, v.loja.objetivoEm, v.loja.entradaEm], [4800, 250, 10, 'percentagem', hoje()]);
  assert.equal((await m.pedir('POST', '/garagem/consultas', { consulta: id }, dono.cookie)).json.dados.id, v.id);
  const semAno = await consultar(ana, { entrada: { ...entrada, ano: null, anoMin: 2008, anoMax: 2010 } }); assert.equal((await m.pedir('POST', '/garagem/consultas', { consulta: semAno }, ana.cookie)).estado, 400);
});
test('os avisos juntam os carros do mesmo dono, dizem quanto mudou e não se repetem', async () => {
  const m = await montar(), ana = await m.conta('ana'), rui = await m.conta('rui');
  for (const aviso of ['semanal', 'mensal', null]) await m.pedir('POST', '/garagem', { ...cooper, aviso, nome: aviso ?? 'sem aviso' }, ana.cookie);
  await m.pedir('POST', '/garagem', cooper, rui.cookie);
  await tratarGaragens(m.ctx); assert.deepEqual(await m.sino(ana), [], 'ainda não passou uma semana');
  const envelhecer = () => m.db.query(`update viatura set proximo_aviso = current_date - 1 where aviso is not null`);
  await envelhecer(); await tratarGaragens(m.ctx); await tratarGaragens(m.ctx);
  const [a, ...mais] = await m.sino(ana); assert.equal(mais.length, 0); assert.deepEqual([a.tipo, a.dados.total, a.dados.carros.map((c: any) => [c.mercado, c.antes])], ['garagem-valor', 2, [[7000, null], [7000, null]]]);
  assert.deepEqual(await m.sino(rui), []);
  await m.mercado(-250); await m.db.query('update viatura_valor set dia = dia - 7'); await envelhecer(); await tratarGaragens(m.ctx);
  const b = (await m.sino(ana))[0]; assert.deepEqual(b.dados.carros.map((c: any) => [c.mercado, c.antes]), [[6750, 7000], [6750, 7000]]);
  assert.equal((await m.db.query('select count(*)::int n from viatura_valor')).rows[0].n, 8, 'todos se medem uma vez por semana, com ou sem aviso');
  await criarEnvioAviso({ db: m.db, siteUrl: m.siteUrl, correio: { enviar: async e => { m.emails.push(e as any); } } })(m.pedidos.at(-1)!, false);
  assert.match(m.emails.at(-1)!.texto, /6\.750 €, menos 250 € do que no aviso anterior/); assert.doesNotMatch(m.emails.at(-1)!.texto, /aconselh|recomendamos|deve /);
});
test('só conta como mudança a partir do limite, e com anúncios que cheguem', () => {
  assert.deepEqual(mudouMuito([7000, 9000, 6650], 5), { antes: 7000, agora: 6650 }); assert.equal(mudouMuito([7000, 6651], 5), null); assert.deepEqual(mudouMuito([20, 24], 20, 15), { antes: 20, agora: 24 });
  for (const [v, minimo] of [[[], 1], [[5], 1], [[10, 20], 15]] as const) assert.equal(mudouMuito([...v], 20, minimo), null);
});
test('quem liga o aviso de subidas e descidas recebe os números uma vez, e mais ninguém', async () => {
  const m = await montar(), ana = await m.conta('ana'), rui = await m.conta('rui'), dono = await m.lojista('dono'), criar = async (c: { cookie: string }, o: object = {}) => (await m.pedir('POST', '/garagem', { ...cooper, ...o }, c.cookie)).json.dados;
  const v = await criar(ana), semAviso = await criar(ana, { nome: 'Sem aviso' }), daLoja = await criar(dono, { loja }); assert.equal(v.tendencia, false); assert.ok(!('tendenciaDesde' in v));
  const ligar = (id: string, c: { cookie: string }, ligada: unknown = true) => m.pedir('PUT', `/garagem/${id}/tendencia`, { ligada }, c.cookie);
  assert.equal((await ligar(v.id, rui)).estado, 404); assert.equal((await ligar(daLoja.id, dono)).estado, 403); assert.equal((await ligar(v.id, ana, 'sim')).estado, 400); assert.equal((await ligar(v.id, ana)).json.dados.tendencia, true);
  const quem = async (c: { cookie: string }) => (await m.sino(c)).filter(n => n.tipo === 'garagem-tendencia'), antes = (dias: number, mercado: number) => m.db.query('insert into viatura_valor (viatura_id, dia, mercado, anuncios) values ($1, $2, $3, 9) on conflict (viatura_id, dia) do update set mercado = excluded.mercado', [v.id, ha(dias), mercado]);
  await tratarGaragens(m.ctx); assert.equal((await quem(ana)).length, 0); await antes(40, 9000); await antes(28, 7100); await tratarGaragens(m.ctx); assert.equal((await quem(ana)).length, 0, 'o valor de há 40 dias já não conta');
  await antes(28, 7500); await m.db.query("insert into viatura_valor (viatura_id, dia, mercado, anuncios) values ($1, $2, 9000, 9)", [semAviso.id, ha(28)]); await tratarGaragens(m.ctx); await tratarGaragens(m.ctx); const [n, ...mais] = await quem(ana);
  assert.equal(mais.length, 0, 'não se repete'); assert.deepEqual(n.dados, { total: 1, carros: [{ id: v.id, carro: 'Mini Cooper de 2009'.replace('Mini', 'mini'), mercado: { antes: 7500, agora: 7000 }, anuncios: null }] });
  await criarEnvioAviso({ db: m.db, siteUrl: m.siteUrl, correio: { enviar: async e => { m.emails.push(e as any); } } })(m.pedidos.at(-1)!, false); const { texto } = m.emails.at(-1)!;
  assert.match(texto, /desceu 7%, de 7\.500 € para 7\.000 €/); assert.match(texto, new RegExp(`carro=${v.id}`)); assert.doesNotMatch(texto, /aconselh|recomendamos|deve |altura|venda /i);
  // Mudar os quilómetros muda o preço do carro, e não o mercado. Desligado, não avisa.
  await m.db.query('update viatura set tendencia_desde = null'); await m.pedir('PUT', `/garagem/${v.id}`, { ...cooper, km: 203_000 }, ana.cookie); await tratarGaragens(m.ctx); assert.equal((await quem(ana)).length, 1);
  await m.db.query('update viatura set tendencia_desde = null'); await ligar(v.id, ana, false); await tratarGaragens(m.ctx); assert.equal((await quem(ana)).length, 1);
});
test('o número de anúncios também conta, sem confundir um site novo com mais oferta', async () => {
  const m = await comContas(), ana = await m.conta('ana'), ctx = { db: m.db, avisos: { enviar: () => {} }, fila: SEM_FILA }; for (const f of ['a', 'b']) await registarFonte(m.db, f, 'teste');
  const varios = (n: number, de = 0) => Array.from({ length: n }, (_, i) => an(de + i, 7000)), recolher = (f: string, l: AnuncioLido[], dias: number) => guardar(m.db, f, { anuncios: l, completa: true, nota: null }, ha(dias));
  await recolher('a', varios(20), 20); const { id } = (await m.pedir('POST', '/garagem', { ...cooper, km: null }, ana.cookie)).json.dados; await m.pedir('PUT', `/garagem/${id}/tendencia`, { ligada: true }, ana.cookie);
  const ver = async () => { await tratarGaragens(ctx); return ((await m.pedir('GET', '/notificacoes', undefined, ana.cookie)).json.dados as any[]).filter(n => n.tipo === 'garagem-tendencia'); };
  await recolher('a', varios(23), 2); await recolher('b', varios(30, 500), 2); assert.equal((await ver()).length, 0, '23 em vez de 20, e o site novo não conta');
  await recolher('a', varios(24), 0); const [n] = await ver(); assert.deepEqual(n.dados.carros[0].anuncios, { antes: 20, agora: 24 }); assert.equal((await ver()).length, 1);
});
test('o relatório de um carro junta os semelhantes, a evolução e a oferta na zona, e é só de quem o tem', async () => {
  const m = await montar(), ana = await m.conta('ana'), rui = await m.conta('rui'), dono = await m.lojista('dono'); await guardar(m.db, 'a', { anuncios: nove().map((a, i) => ({ ...a, distrito: i < 4 ? 'Porto' : i < 6 ? 'Madeira' : 'Lisboa' })), completa: true, nota: null }, hoje());
  const { id } = (await m.pedir('POST', '/garagem', cooper, ana.cookie)).json.dados, pedir = (c: { cookie: string }, qual = id) => m.pedir('GET', `/garagem/${qual}/relatorio`, undefined, c.cookie), r = (await pedir(ana)).json.dados;
  assert.deepEqual([r.viatura.id, r.viatura.valores.length, r.avaliacao.precos.mercado, r.avaliacao.parecidos], [id, 1, 7000, 9]); assert.deepEqual(r.oferta.zonas.map((o: any) => [o.zona, o.anuncios]), [['Porto', 4], ['Continente', 7], ['Portugal inteiro', 9]]);
  assert.equal((await pedir(rui)).estado, 404); assert.equal((await m.pedir('GET', `/garagem/${id}/relatorio`)).estado, 401); assert.equal((await pedir(dono)).estado, 403);
});
test('aos 30, 60 e 90 dias avisa quem gere a loja, uma vez cada', async () => {
  const m = await montar(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), gil = await m.gerente('gil', dono);
  for (const d of [29, 40]) await m.pedir('POST', '/garagem', { ...cooper, loja: { ...loja, entradaEm: ha(d) } }, dono.cookie);
  await tratarGaragens(m.ctx); assert.equal((await m.sino(gil)).length, 0, 'o de 40 dias já entrou assim');
  const passar = (n: number) => m.db.query(`update viatura set entrada_em = entrada_em - $1::int`, [n]);
  await passar(1); await tratarGaragens(m.ctx); await tratarGaragens(m.ctx);
  for (const c of [dono, gil]) assert.deepEqual((await m.sino(c)).filter(n => n.tipo === 'garagem-parado').map(n => [n.dados.total, n.dados.carros[0].dias, n.dados.carros[0].mercado]), [[1, 30, 7000]]);
  assert.equal((await m.sino(rita)).length, 0);
  await passar(70); await tratarGaragens(m.ctx); assert.deepEqual((await m.sino(gil))[0].dados.carros.map((c: any) => c.dias), [111, 100]);
});

const xlsx = Buffer.from('PK\x03\x04..[Content_Types].xml..xl/workbook.xml', 'latin1'), zip = Buffer.from('PK\x03\x04..carros.csv', 'latin1'), csv = Buffer.from('marca;modelo\nMini;Cooper');
test('lê o formato do ficheiro pelo conteúdo', () => {
  assert.deepEqual([xlsx, zip, csv].map(b => lerFicheiroStock(b)?.extensao), ['xlsx', 'zip', 'csv']);
  const maus = [Buffer.concat([xlsx, Buffer.from('xl/vbaProject.bin')]), Buffer.from('PK\x03\x04[Content_Types].xml word/document.xml', 'latin1'), Buffer.from('<html>;\n<script>'), Buffer.from('só uma linha'), Buffer.from('a;b\n\x00\x01'), Buffer.from('%PDF-1.7;\nx\x00')];
  for (const b of maus) assert.equal(lerFicheiroStock(b), null, b.toString('latin1').slice(0, 30));
});
test('o ficheiro segue por email para a equipa, e a loja vê em que ponto está', async () => {
  const m = await montar(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), gil = await m.gerente('gil', dono), outra = await m.lojista('outra');
  const enviar = async (c: { cookie: string }, corpo: Buffer, nome = '../../Stock <b>.xlsm') => { const r = await fetch(`${m.base}/garagem/stock?nome=${encodeURIComponent(nome)}`, { method: 'POST', headers: { cookie: c.cookie, 'content-type': 'application/octet-stream' }, body: new Uint8Array(corpo) }); return { estado: r.status, json: await r.json() as any }; };
  assert.equal((await enviar(rita, xlsx)).estado, 403); assert.equal((await enviar(gil, Buffer.from('x'))).estado, 400); assert.equal((await enviar(gil, Buffer.alloc(4 * 1024 * 1024 + 1))).estado, 413);
  const r = await enviar(gil, xlsx), [e] = r.json.dados, email = m.emails.at(-1)! as any;
  assert.deepEqual([e.nome, e.estado, e.pessoa], ['Stock b.xlsx', 'recebido', 'gil']); assert.deepEqual([email.para, email.responderPara, email.anexos[0].nome, email.anexos[0].dados.equals(xlsx)], ['stock@exemplo.pt', gil.email, 'Stock b.xlsx', true]);
  assert.equal((await m.pedir('GET', '/garagem/stock', undefined, outra.cookie)).json.dados.length, 0);
  await marcarEnvio(m.ctx, e.id, 'tratamento'); assert.equal(m.pedidos.length, 0); await marcarEnvio(m.ctx, e.id, 'concluido'); await marcarEnvio(m.ctx, e.id, 'concluido');
  assert.equal(m.pedidos.length, 2, 'só o fim segue por email, uma vez para cada um'); assert.equal((await m.pedir('GET', '/garagem/stock', undefined, dono.cookie)).json.dados[0].estado, 'concluido'); assert.equal((await m.sino(gil)).length, 2);
  for (let i = 0; i < 4; i++) assert.equal((await enviar(dono, zip, 'a.zip')).estado, 200); assert.equal((await enviar(dono, zip)).estado, 429);
});
test('se o email falhar, o envio não fica', async t => {
  t.mock.method(console, 'error', () => {});
  const m = await comContas({ correio: { enviar: async e => { if (e.para === 'stock@exemplo.pt') throw Object.assign(new Error('x'), { code: 'ETIMEDOUT' }); } } }), dono = await m.lojista('dono');
  const r = await fetch(`${m.base}/garagem/stock?nome=a.csv`, { method: 'POST', headers: { cookie: dono.cookie, 'content-type': 'application/octet-stream' }, body: new Uint8Array(csv) });
  assert.equal(r.status, 503); assert.equal((await m.db.query('select count(*)::int n from stock_envio')).rows[0].n, 0);
});
test('números e datas como se escrevem em Portugal', () => {
  assert.deepEqual(['12.500,50 €', '12500', '12.500', '9.5', '', 'abc'].map(lerNumero), [12500.5, 12500, 12500, 9.5, null, NaN]);
  assert.deepEqual(['2026-12-27', '7/12/2026', '31/02/2026', 'ontem'].map(lerData), ['2026-12-27', '2026-12-07', null, null]);
});
test('o CSV da equipa entra todo ou nada, e carregar outra vez não apaga o que a loja escreveu', async () => {
  const m = await montar(), dono = await m.lojista('dono'); await refazerCatalogo(m.db); const cat = await catalogo(m.db);
  const cabecalho = 'Referencia;Marca;Modelo;Ano;Km;Combustivel;Caixa;Entrada;Preco_compra\n', mau = lerCsvStock(`${cabecalho}A1;Mini;Cooper;2009;206000;Gasóleo;Manual;01/12/2020;5.000\nA1;Mini;Clio;1800;;vapor;;amanhã;x`, cat, hoje());
  assert.equal(mau.carros.length, 1); assert.match(mau.erros.join(), /Linha 3: referencia "A1" repetida, modelo "Clio", entrada "amanhã", preco_compra "x", combustivel "vapor", ano "1800"/);
  assert.deepEqual(await carregarNaGaragem(m.db, dono.loja, mau.carros), { novos: 1, atualizados: 0 });
  const [v] = (await m.pedir('GET', '/garagem', undefined, dono.cookie)).json.dados; assert.deepEqual([v.modelo, v.combustivel, v.loja.entradaEm, v.loja.precoCompra], ['cooper', 'diesel', '2020-12-01', 5000]);
  const corpo = { nome: v.nome, marca: v.marca, modelo: v.modelo, ano: v.ano, km: v.km, combustivel: v.combustivel, caixa: v.caixa, aviso: 'semanal', loja: { ...v.loja, objetivo: 900, custoDia: 7 } };
  assert.equal((await m.pedir('PUT', `/garagem/${v.id}`, corpo, dono.cookie)).estado, 200);
  const outra = lerCsvStock(`${cabecalho}A1;MINI;cooper;2009;210000;;;01/12/2020;`, cat, hoje()); assert.deepEqual(outra.erros, []); assert.deepEqual(await carregarNaGaragem(m.db, dono.loja, outra.carros), { novos: 0, atualizados: 1 });
  const d = (await m.pedir('GET', `/garagem/${v.id}`, undefined, dono.cookie)).json.dados; assert.deepEqual([d.km, d.combustivel, d.aviso, d.loja.objetivo, d.loja.custoDia, d.loja.precoCompra], [210000, 'diesel', 'semanal', 900, 7, 5000]);
  // O ano do ficheiro fica no lugar do intervalo que se escreveu no site.
  assert.equal((await m.pedir('PUT', `/garagem/${v.id}`, { ...corpo, ano: null, anoMin: 2008 }, dono.cookie)).estado, 200); await carregarNaGaragem(m.db, dono.loja, outra.carros);
  const e = (await m.pedir('GET', `/garagem/${v.id}`, undefined, dono.cookie)).json.dados; assert.deepEqual([e.ano, 'anoMin' in e], [2009, false]);
});
