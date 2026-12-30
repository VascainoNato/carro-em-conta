import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import type { Router } from 'express';
import { WebSocket } from 'ws';
import { ANEXO_BYTES, MENSAGENS_POR_PAGINA } from '../src/config/chat.ts';
import { lerFormato, limparNome } from '../src/hooks/anexo.hook.ts';
import { chatRoutes } from '../src/routes/chat.routes.ts';
import { limparAnexos } from '../src/services/chat.service.ts';
import { criarFicheiros } from '../src/ficheiros/disco.ts';
import { comContas } from './apoio/contas.ts';

const UM = '7f1f9a52-6a1c-4c0e-9a59-0d4a3ce0b111';
const entrada = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 };
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(50)]), PDF = Buffer.from('%PDF-1.7 teste');
type M = Awaited<ReturnType<typeof comContas>>;
type P = { id: string; cookie: string };

/** Duas lojas: na primeira, o dono com a rita e o rui; na segunda, só o outro. */
async function equipa(opcoes?: Parameters<typeof comContas>[0]) {
  const m = await comContas(opcoes), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), rui = await m.vendedor('rui', dono), outro = await m.lojista('outro');
  const conversas = async (p: P) => (await m.pedir('GET', '/chat/conversas', undefined, p.cookie)).json.dados as any[];
  const escrever = (p: P, conversa: string, texto: string, extra = {}) => m.pedir('POST', `/chat/conversas/${conversa}/mensagens`, { chave: randomUUID(), texto, ...extra }, p.cookie);
  const ler = async (p: P, conversa: string, q = '') => m.pedir('GET', `/chat/conversas/${conversa}/mensagens${q}`, undefined, p.cookie);
  const direta = async (p: P, com: P) => (await m.pedir('POST', '/chat/conversas/direta', { pessoa: com.id }, p.cookie)).json.dados?.id as string;
  const anexar = async (p: P, tipo: string, dados: Buffer, nome = 'x') => {
    const r = await fetch(`${m.base}/chat/anexos?${new URLSearchParams({ tipo, nome })}`, { method: 'POST', headers: { cookie: p.cookie, 'content-type': 'application/octet-stream' }, body: new Uint8Array(dados) });
    return { estado: r.status, json: await r.json() as any };
  };
  const abrir = (p: P, id: string, cabecalhos = {}) => fetch(`${m.base}/chat/anexos/${id}`, { headers: { cookie: p.cookie, ...cabecalhos } });
  return { ...m, dono, rita, rui, outro, conversas, escrever, ler, direta, anexar, abrir };
}
/** Uma ligação que guarda o que recebe. "ate" espera por um evento que sirva. */
function ligar(m: M, cookie: string, { origin = m.siteUrl, caminho = '/chat/ligacao' } = {}) {
  const ws = new WebSocket(`${m.base.replace('http', 'ws')}${caminho}`, { headers: { cookie }, origin }), recebidos: any[] = [], espera: (() => void)[] = [];
  ws.on('message', d => { recebidos.push(JSON.parse(String(d))); espera.splice(0).forEach(f => f()); });
  const ate = async (serve: (e: any) => boolean) => {
    const fim = Date.now() + 3000;
    for (;;) {
      const e = recebidos.find(serve); if (e) return e;
      if (Date.now() > fim) throw new Error(`Não chegou. Recebidos: ${JSON.stringify(recebidos)}`);
      await Promise.race([new Promise<void>(r => espera.push(r)), new Promise(r => setTimeout(r, 100))]);
    }
  };
  const fechou = new Promise<number>(r => ws.on('close', r)), recusada = new Promise<number>(r => { ws.on('unexpected-response', (_q, res) => { r(res.statusCode!); ws.terminate(); }); ws.on('open', () => r(101)); ws.on('error', () => {}); });
  return { ws, recebidos, ate, fechou, estado: recusada };
}

test('RBAC: nenhuma rota do chat abre sem sessão, o particular não chega às da equipa, e só o lojista mexe em grupos', async () => {
  const m = await equipa(), ana = await m.conta('ana');
  const rotas = (chatRoutes({} as never) as Router).stack.filter(l => l.route).flatMap(l => Object.keys((l.route as any).methods).map(x => ({ metodo: x.toUpperCase(), caminho: l.route!.path.replace(/:\w+/g, UM) })));
  assert.ok(rotas.length >= 12);
  const DA_EQUIPA = ['/pessoas', '/conversas/direta', '/conversas/grupo', `/conversas/${UM}/grupo`]; for (const c of DA_EQUIPA) assert.ok(rotas.some(r => r.caminho === c), c);
  for (const { metodo, caminho } of rotas) {
    const corpo = metodo === 'GET' ? undefined : {};
    assert.equal((await m.pedir(metodo, `/chat${caminho}`, corpo)).estado, 401, caminho);
    // Sem nenhuma conversa com um stand, o resto responde como se não existisse nada.
    const { estado, json } = await m.pedir(metodo, `/chat${caminho}`, corpo, ana.cookie);
    if (DA_EQUIPA.includes(caminho)) assert.equal(json.erro.codigo, 'SEM_PERMISSAO', caminho); else if (caminho === '/conversas') assert.deepEqual(json.dados, []); else assert.ok(estado === 400 || estado === 404, `${metodo} ${caminho}: ${estado}`);
  }
  assert.equal((await m.pedir('POST', '/chat/conversas/grupo', { nome: 'Vendas', pessoas: [m.rui.id] }, m.rita.cookie)).json.erro.codigo, 'SEM_PERMISSAO');
});
test('toda a loja: aparece sozinho, conta as que estão por ler e nunca sai da loja', async () => {
  const m = await equipa(), [geral] = await m.conversas(m.dono);
  assert.equal(geral.tipo, 'geral'); assert.equal(geral.participantes.length, 3);
  const { json } = await m.escrever(m.dono, geral.id, ' Bom dia <b>equipa</b> ');
  assert.equal(json.dados.texto, 'Bom dia <b>equipa</b>');
  const daRita = (await m.conversas(m.rita))[0]; assert.deepEqual([daRita.porLer, daRita.ultima.texto], [1, 'Bom dia <b>equipa</b>']);
  assert.equal((await m.conversas(m.dono))[0].porLer, 0);
  await m.pedir('PUT', `/chat/conversas/${geral.id}/lida`, { ate: 9e9 }, m.rita.cookie); assert.equal((await m.conversas(m.rita))[0].porLer, 0);
  for (const r of [await m.ler(m.outro, geral.id), await m.escrever(m.outro, geral.id, 'olá'), await m.pedir('PUT', `/chat/conversas/${geral.id}/lida`, { ate: 1 }, m.outro.cookie).then(async () => m.ler(m.outro, geral.id))]) assert.equal(r.estado, 404);
  assert.notEqual((await m.conversas(m.outro))[0].id, geral.id);
  const pessoas = (await m.pedir('GET', '/chat/pessoas', undefined, m.rita.cookie)).json.dados;
  assert.deepEqual(pessoas.map((p: any) => p.nome), ['dono', 'rita', 'rui']); assert.ok(!JSON.stringify(pessoas).includes('@'));
});
test('conversa a dois: é uma só, e nem o lojista a lê', async () => {
  const m = await equipa(), id = await m.direta(m.rita, m.rui);
  assert.equal(await m.direta(m.rui, m.rita), id);
  const { json } = await m.escrever(m.rita, id, 'segredo');
  assert.deepEqual((await m.ler(m.rui, id)).json.dados.map((x: any) => x.texto), ['segredo']);
  assert.equal((await m.ler(m.dono, id)).estado, 404); assert.ok(!(await m.conversas(m.dono)).some(c => c.id === id));
  assert.equal((await m.pedir('DELETE', `/chat/mensagens/${json.dados.id}`, undefined, m.dono.cookie)).estado, 404);
  assert.equal((await m.pedir('DELETE', `/chat/mensagens/${json.dados.id}`, undefined, m.rui.cookie)).estado, 404);
  assert.equal(await m.direta(m.rita, m.outro), undefined); assert.equal(await m.direta(m.rita, m.rita), undefined);
  // Suspensa a outra pessoa, já não há a quem escrever, mas o que se disse fica.
  await m.pedir('PUT', `/loja/colaboradores/${m.rui.id}/acesso`, { ativo: false }, m.dono.cookie);
  assert.equal((await m.escrever(m.rita, id, 'estás aí?')).estado, 400); assert.equal((await m.ler(m.rita, id)).json.dados.length, 1);
});
test('grupo: quem entra só vê a partir daí, e quem sai deixa de ver', async () => {
  const m = await equipa(), grupo = async (pessoas: string[], id?: string, nome = 'Vendas') => m.pedir(id ? 'PUT' : 'POST', id ? `/chat/conversas/${id}/grupo` : '/chat/conversas/grupo', { nome, pessoas }, m.dono.cookie);
  const id = (await grupo([m.rita.id, m.outro.id])).json.dados.id;
  assert.equal((await m.conversas(m.dono)).find(c => c.id === id).participantes.length, 2, 'ninguém de outra loja entra');
  await m.escrever(m.dono, id, 'antes'); await grupo([m.rita.id, m.rui.id], id, 'Compras'); await m.escrever(m.dono, id, 'depois');
  assert.deepEqual((await m.ler(m.rui, id)).json.dados.map((x: any) => x.texto), ['depois']); assert.equal((await m.ler(m.rita, id)).json.dados.length, 2);
  assert.equal((await m.conversas(m.rui)).find(c => c.id === id).nome, 'Compras');
  await grupo([m.rui.id], id); assert.equal((await m.ler(m.rita, id)).estado, 404); assert.equal((await m.escrever(m.rita, id, 'x')).estado, 404);
  // "Toda a loja" não é um grupo que se possa mudar.
  assert.equal((await grupo([m.rui.id], (await m.conversas(m.dono)).find(c => c.tipo === 'geral').id)).estado, 404);
});
test('mensagens: repetir um envio não duplica, as páginas não saltam nenhuma, e apagar tira o texto', async () => {
  const m = await equipa(), id = (await m.conversas(m.dono))[0].id, chave = randomUUID();
  const [a, b] = await Promise.all([1, 2].map(() => m.pedir('POST', `/chat/conversas/${id}/mensagens`, { chave, texto: 'uma' }, m.dono.cookie)));
  assert.equal(a!.json.dados.id, b!.json.dados.id);
  await m.db.query("insert into mensagem (conversa_id, autor_id, chave, texto) select $1, $2, gen_random_uuid(), 'n' || i from generate_series(1, 60) i", [id, m.rita.id]);
  const p1 = await m.ler(m.dono, id), p2 = await m.ler(m.dono, id, `?antes=${p1.json.dados.at(-1).id}`), todas = [...p1.json.dados, ...p2.json.dados];
  assert.deepEqual([p1.json.dados.length, p1.json.meta.haMais, p2.json.meta.haMais, new Set(todas.map((x: any) => x.id)).size], [MENSAGENS_POR_PAGINA, true, false, 61]);
  await m.pedir('DELETE', `/chat/mensagens/${a!.json.dados.id}`, undefined, m.dono.cookie);
  const apagada = (await m.ler(m.rita, id, `?antes=${a!.json.dados.id + 1}`)).json.dados[0]; assert.deepEqual([apagada.apagada, apagada.texto], [true, '']);
  assert.equal((await m.db.query('select texto from mensagem where id = $1', [a!.json.dados.id])).rows[0].texto, '');
  assert.equal((await m.escrever(m.dono, id, '   ')).estado, 400); assert.equal((await m.escrever(m.dono, id, 'a'.repeat(4001))).estado, 400);
});
test('conversas: vêm as mais recentes, e a que está aberta vem sempre', async () => {
  const m = await equipa(), ids: string[] = [];
  for (let i = 0; i < 5; i++) {
    const id = (await m.pedir('POST', '/chat/conversas/grupo', { nome: `Grupo ${i}`, pessoas: [m.rita.id] }, m.dono.cookie)).json.dados.id;
    ids.push(id); await m.escrever(m.dono, id, `olá ${i}`);
  }
  const ver = async (q: string, p: P = m.dono) => (await m.pedir('GET', `/chat/conversas?${q}`, undefined, p.cookie)).json.dados.map((c: any) => c.id) as string[];
  assert.deepEqual(await ver('quantas=2'), [ids[4], ids[3]]);
  assert.deepEqual((await ver(`quantas=2&aberta=${ids[0]}`)).sort(), [ids[4], ids[3], ids[0]].sort());
  assert.ok(!(await ver(`quantas=2&aberta=${ids[0]}`, m.rui)).includes(ids[0]!), 'quem não está na conversa não a recebe por saber o id');
});
test('ritmo: uma pessoa a enviar sem parar é travada', async () => {
  const m = await equipa(), id = (await m.conversas(m.dono))[0].id, r = await Promise.all(Array.from({ length: 65 }, () => m.escrever(m.dono, id, 'x')));
  assert.equal(r.filter(x => x.estado === 429).length, 5); assert.equal((await m.escrever(m.rita, id, 'eu não')).estado, 200);
});
test('ficheiros: vale o conteúdo, não o nome', () => {
  const docx = Buffer.from('PK\x03\x04..[Content_Types].xml..word/document.xml', 'latin1');
  assert.equal(lerFormato('documento', docx)?.extensao, 'docx'); assert.equal(lerFormato('documento', Buffer.concat([docx, Buffer.from('word/vbaProject.bin')])), null);
  assert.equal(lerFormato('documento', Buffer.from('PK\x03\x04 um zip qualquer', 'latin1')), null);
  assert.equal(lerFormato('imagem', PNG)?.mime, 'image/png'); assert.equal(lerFormato('audio', Buffer.from('\0\0\0\x20ftypisom', 'latin1'))?.mime, 'audio/mp4'); assert.equal(lerFormato('video', Buffer.from('\0\0\0\x20ftypqt  ', 'latin1'))?.extensao, 'mov');
  for (const mau of ['<svg xmlns="http://www.w3.org/2000/svg">', '<!doctype html>', 'MZ', '']) for (const t of ['imagem', 'audio', 'video', 'documento'] as const) assert.equal(lerFormato(t, Buffer.from(mau)), null);
  assert.equal(limparNome('../../etc/pass\u202Ewd.exe', 'pdf'), 'passwd.pdf'); assert.equal(limparNome('', 'png'), 'ficheiro.png');
});
test('ficheiros: só abre quem está na conversa, e apagar a mensagem apaga o ficheiro', async () => {
  const m = await equipa(), id = await m.direta(m.rita, m.rui), a = (await m.anexar(m.rita, 'documento', PDF, 'Fatura nº 1.html')).json.dados;
  assert.equal(a.nome, 'Fatura nº 1.pdf');
  assert.equal((await m.abrir(m.rui, a.id)).status, 404, 'ainda não foi enviado');
  assert.equal((await m.escrever(m.rui, id, '', { anexo: a.id })).estado, 400, 'não é dele');
  const msg = (await m.escrever(m.rita, id, '', { anexo: a.id })).json.dados; assert.equal(msg.anexo.id, a.id);
  assert.equal((await m.escrever(m.rita, id, '', { anexo: a.id })).estado, 400, 'já foi usado');
  const r = await m.abrir(m.rui, a.id);
  assert.deepEqual([r.status, r.headers.get('content-type'), r.headers.get('x-content-type-options'), r.headers.get('cache-control')], [200, 'application/pdf', 'nosniff', 'private, no-cache']);
  assert.match(r.headers.get('content-disposition')!, /^attachment; /); assert.deepEqual(Buffer.from(await r.arrayBuffer()), PDF);
  assert.equal((await m.abrir(m.rui, a.id, { range: 'bytes=0-3' })).status, 206);
  for (const p of [m.dono, m.outro, { id: '', cookie: '' }]) assert.ok([401, 404].includes((await m.abrir(p, a.id)).status));
  await m.pedir('DELETE', `/chat/mensagens/${msg.id}`, undefined, m.rita.cookie);
  assert.equal((await m.abrir(m.rui, a.id)).status, 404); assert.deepEqual(await readdir(path.join(m.pasta, m.dono.loja)), []);
});
test('ficheiros: recusa o que não aceita sem deixar restos, e limpa os que nunca seguiram', async () => {
  const m = await equipa(), pasta = path.join(m.pasta, m.dono.loja);
  assert.equal((await m.anexar(m.rita, 'imagem', Buffer.from('<svg onload=alert(1)>'), 'foto.png')).estado, 400);
  assert.equal((await m.anexar(m.rita, 'imagem', Buffer.concat([PNG, Buffer.alloc(ANEXO_BYTES.imagem)]))).estado, 413);
  assert.deepEqual(await readdir(pasta), []);
  await m.db.query(`insert into anexo (loja_id, tipo, nome, mime, bytes) values ($1, 'video', 'v', 'video/mp4', $2)`, [m.dono.loja, 2 ** 31]);
  assert.equal((await m.anexar(m.rita, 'imagem', PNG)).estado, 400, 'loja cheia'); assert.equal((await m.anexar(m.outro, 'imagem', PNG)).estado, 200);
  await m.db.query('delete from anexo where bytes > 1000'); await m.anexar(m.rita, 'imagem', PNG);
  await m.db.query("update anexo set criado_em = now() - interval '25 hours' where loja_id = $1", [m.dono.loja]);
  await limparAnexos(m.db, criarFicheiros(m.pasta)); assert.deepEqual(await readdir(pasta), []);
});
test('partilhar uma consulta: segue o resumo e o PDF, e quem a recebe pode abri-la', async () => {
  let falha = false;
  const m = await equipa({ relatorios: { proposta: async () => null, criar: async () => { if (falha) throw new Error('x'); return { nome: 'clio.pdf', titulo: 't', carro: 'c', dados: PDF }; } } });
  const consulta = (await m.pedir('POST', '/conta/consultas', { entrada }, m.rita.cookie)).json.dados, id = await m.direta(m.rita, m.rui);
  const partilhar = (p: P, q = consulta.id) => m.pedir('POST', `/chat/conversas/${id}/consultas`, { chave: randomUUID(), consulta: q, texto: 'Que achas?' }, p.cookie);
  const abrir = async (p: P) => (await m.pedir('GET', `/conta/consultas/${consulta.id}`, undefined, p.cookie)).estado;
  assert.equal(await abrir(m.rui), 404); assert.equal((await partilhar(m.rui)).estado, 404, 'só as próprias'); assert.equal((await partilhar(m.outro)).estado, 404);
  const msg = (await partilhar(m.rita)).json.dados;
  assert.deepEqual([msg.texto, msg.consulta.id, msg.consulta.resumo.entrada.modelo, msg.anexo.nome, 'visto' in msg.consulta.resumo], ['Que achas?', consulta.id, 'clio', 'clio.pdf', false]);
  assert.equal(await abrir(m.rui), 200); assert.equal(await abrir(m.outro), 404);
  falha = true; const outra = (await m.pedir('POST', '/conta/consultas', { entrada }, m.rita.cookie)).json.dados.id;
  assert.equal((await partilhar(m.rita, outra)).estado, 503); assert.equal((await m.ler(m.rui, id)).json.dados.length, 1);
});
test('cancelar uma consulta partilhada: fecha o cartão, o PDF e a consulta a toda a gente, e reativar devolve tudo', async () => {
  const m = await equipa({ relatorios: { proposta: async () => null, criar: async () => ({ nome: 'clio.pdf', titulo: 't', carro: 'c', dados: PDF }) } }), id = await m.direta(m.rita, m.rui), { json } = await m.pedir('POST', '/conta/consultas', { entrada }, m.rita.cookie), c = json.dados.id;
  const msg = (await m.pedir('POST', `/chat/conversas/${id}/consultas`, { chave: randomUUID(), consulta: c }, m.rita.cookie)).json.dados, rui = ligar(m, m.rui.cookie); assert.equal(await rui.estado, 101);
  const ver = async (p: P) => [(await m.pedir('GET', `/conta/consultas/${c}`, undefined, p.cookie)).estado, (await m.pedir('GET', `/conta/consultas/numero/${json.dados.numero}`, undefined, p.cookie)).estado, (await m.abrir(p, msg.anexo.id)).status];
  const naLoja = async () => { const l = await m.pedir('GET', '/loja/consultas', undefined, m.dono.cookie), e = await m.pedir('GET', '/loja/colaboradores', undefined, m.dono.cookie); return [l.json.meta.total, e.json.dados.colaboradores.find((x: any) => x.id === m.rita.id).consultas]; };
  assert.deepEqual([await ver(m.rui), await ver(m.dono), await naLoja()], [[200, 200, 200], [200, 200, 404], [1, 1]]);
  await m.pedir('PATCH', `/conta/consultas/${c}`, { nome: 'Do João' }, m.rita.cookie); await rui.ate(e => e.tipo === 'consulta' && e.conversa === id);
  assert.deepEqual((({ nome, numero }) => [nome, numero])((await m.ler(m.rui, id)).json.dados[0].consulta.resumo), ['Do João', json.dados.numero]);
  // O responsável abre, mas não gere.
  for (const p of [m.dono, m.rui]) for (const [metodo, onde, corpo] of [['PATCH', '', { nome: 'x' }], ['DELETE', '', undefined], ['GET', '/acessos', undefined], ['DELETE', `/acessos/${id}`, undefined], ['POST', '/reativar', undefined]] as const) assert.equal((await m.pedir(metodo, `/conta/consultas/${c}${onde}`, corpo, p.cookie)).estado, 404, metodo + onde);
  rui.recebidos.length = 0; await m.pedir('DELETE', `/conta/consultas/${c}`, undefined, m.rita.cookie); await rui.ate(e => e.tipo === 'consulta');
  assert.deepEqual([await ver(m.rui), await ver(m.dono), await naLoja()], [[409, 409, 404], [409, 409, 404], [0, 0]]); assert.deepEqual(await ver(m.rita), [409, 409, 404]);
  // Só quem a fez recebe o código que mostra "Reativar". Quem não tinha acesso não fica a saber que existe.
  const porque = async (p: P) => (await m.pedir('GET', `/conta/consultas/${c}`, undefined, p.cookie)).json.erro;
  assert.deepEqual([await porque(m.rita), await porque(m.rui), await porque(m.dono)].map(e => e.codigo), ['CONSULTA_CANCELADA', 'CONSULTA_INDISPONIVEL', 'CONSULTA_INDISPONIVEL']); assert.doesNotMatch(JSON.stringify(await porque(m.rui)), /João|Clio/i);
  for (const p of [m.dono, m.rui]) assert.equal((await m.pedir('POST', `/conta/consultas/${c}/reativar`, undefined, p.cookie)).estado, 404);
  for (const x of [(await m.ler(m.rui, id)).json.dados[0], (await m.conversas(m.rui)).find(v => v.id === id).ultima]) assert.deepEqual([x.consulta, x.anexo], [{ id: c, resumo: null }, null]);
  await m.pedir('POST', `/conta/consultas/${c}/reativar`, undefined, m.rita.cookie); assert.deepEqual([await ver(m.rui), await ver(m.dono), await naLoja()], [[200, 200, 200], [200, 200, 404], [1, 1]]);
});
test('quem pode ver: mostra as pessoas de cada conversa, e retirar fecha a consulta e apaga o PDF', async () => {
  const m = await equipa({ relatorios: { proposta: async () => null, criar: async () => ({ nome: 'clio.pdf', titulo: 't', carro: 'c', dados: PDF }) } }), dele = await m.direta(m.rita, m.rui), grupo = (await m.pedir('POST', '/chat/conversas/grupo', { nome: 'Vendas', pessoas: [m.rita.id, m.rui.id] }, m.dono.cookie)).json.dados.id;
  const c = (await m.pedir('POST', '/conta/consultas', { entrada }, m.rita.cookie)).json.dados.id, enviar = async (conversa: string, comContas: boolean) => (await m.pedir('POST', `/chat/conversas/${conversa}/consultas`, { chave: randomUUID(), consulta: c, comContas }, m.rita.cookie)).json.dados;
  const acessos = async () => (await m.pedir('GET', `/conta/consultas/${c}/acessos`, undefined, m.rita.cookie)).json.dados, abre = async (p: P) => (await m.pedir('GET', `/conta/consultas/${c}`, undefined, p.cookie)).estado;
  assert.deepEqual(await acessos(), { responsavel: 'Auto dono', conversas: [], links: [] });
  const a = await enviar(dele, true); await enviar(dele, false); await enviar(grupo, false);
  assert.deepEqual((await acessos()).conversas.map((v: any) => [v.id, v.tipo, v.nome, v.pessoas, v.comContas]), [[grupo, 'grupo', 'Vendas', ['dono', 'rui'], false], [dele, 'direta', null, ['rui'], true]]);
  const rui = ligar(m, m.rui.cookie); assert.equal(await rui.estado, 101); const antes = (await readdir(path.join(m.pasta, m.dono.loja))).length;
  const retirar = async (conversa: string) => (await m.pedir('DELETE', `/conta/consultas/${c}/acessos/${conversa}`, undefined, m.rita.cookie)).estado;
  assert.equal(await retirar(dele), 200); await rui.ate(e => e.tipo === 'apagada' && e.id === a.id);
  assert.equal((await readdir(path.join(m.pasta, m.dono.loja))).length, antes - 2); assert.equal((await m.abrir(m.rui, a.anexo.id)).status, 404); assert.equal(await abre(m.rui), 200, 'ainda a tem no grupo');
  // Mesmo depois de sair do grupo, quem a fez retira-a.
  await m.pedir('PUT', `/chat/conversas/${grupo}/grupo`, { nome: 'Vendas', pessoas: [m.rui.id] }, m.dono.cookie); assert.equal(await retirar(grupo), 200); assert.equal(await abre(m.rui), 404); assert.deepEqual((await acessos()).conversas, []);
});
test('partilhar sem as contas: o lucro não chega a quem recebe, nem no cartão, nem no PDF, nem ao abrir', async () => {
  const pedidos: (boolean | undefined)[] = [];
  const m = await equipa({ relatorios: { proposta: async () => null, criar: async (_id, _token, comContas) => { if (comContas !== undefined) pedidos.push(comContas); return { nome: 'clio.pdf', titulo: 't', carro: 'c', dados: PDF }; } } });
  const contas = { operacao: 'comprar', objetivo: 1234, reparacao: 567, preco: 8901, iva: true };
  const consulta = (await m.pedir('POST', '/conta/consultas', { entrada: { ...entrada, preco: null }, contas }, m.rita.cookie)).json.dados.id, id = await m.direta(m.rita, m.rui);
  const partilhar = async (comContas?: boolean) => (await m.pedir('POST', `/chat/conversas/${id}/consultas`, { chave: randomUUID(), consulta, ...(comContas !== undefined && { comContas }) }, m.rita.cookie)).json;
  const abrir = async (p: P) => (await m.pedir('GET', `/conta/consultas/${consulta}`, undefined, p.cookie)).json, escondido = /(?<![\w-])(?:1234|567|8901)(?![\w-])|objetivo|"contas":\{|"simulacao":\{/;
  const msg = (await partilhar(false)).dados;
  assert.doesNotMatch(JSON.stringify(msg), escondido); assert.deepEqual([msg.consulta.resumo.contas, msg.consulta.resumo.valor, msg.consulta.resumo.veredicto], [null, null, null]);
  const recebida = await abrir(m.rui); assert.equal(recebida.dados.id, consulta); assert.doesNotMatch(JSON.stringify(recebida), escondido);
  assert.doesNotMatch(JSON.stringify((await m.ler(m.rui, id)).json), escondido);
  // Quem a fez e o responsável da loja veem tudo. Quem não está na conversa não a abre.
  for (const p of [m.rita, m.dono]) assert.equal((await abrir(p)).dados.contas.objetivo, 1234);
  const maria = await m.vendedor('maria', m.dono); for (const p of [maria, m.outro]) assert.equal((await abrir(p)).erro.codigo, 'NAO_ENCONTRADO');
  const inteira = (await partilhar()).dados; assert.equal((await abrir(m.rui)).dados.contas.objetivo, 1234); assert.deepEqual(pedidos, [false, true]);
  await m.pedir('DELETE', `/chat/mensagens/${inteira.id}`, undefined, m.rita.cookie); assert.equal((await abrir(m.rui)).dados.contas, null);
  await m.pedir('DELETE', `/chat/mensagens/${msg.id}`, undefined, m.rita.cookie); assert.equal((await abrir(m.rui)).erro.codigo, 'NAO_ENCONTRADO');
  await m.db.query('update consulta set visto = null where id = $1', [consulta]); assert.match((await partilhar(false)).erro.mensagem, /antiga/);
});
test('apagar a conta: também quando se partilharam consultas no chat', async () => {
  const m = await equipa({ relatorios: { proposta: async () => null, criar: async () => ({ nome: 'clio.pdf', titulo: 't', carro: 'c', dados: PDF }) } });
  for (const [de, para] of [[m.dono, m.rita], [m.rita, m.dono]] as const) {
    const consulta = (await m.pedir('POST', '/conta/consultas', { entrada }, de.cookie)).json.dados.id, id = await m.direta(de, para);
    assert.equal((await m.pedir('POST', `/chat/conversas/${id}/consultas`, { chave: randomUUID(), consulta }, de.cookie)).estado, 200);
  }
  assert.equal((await m.pedir('DELETE', '/conta', undefined, m.rita.cookie)).estado, 200);
  assert.equal((await m.pedir('DELETE', '/conta?fecharLoja=sim', undefined, m.dono.cookie)).estado, 200);
  assert.equal((await m.db.query('select 1 from conversa where loja_id = $1', [m.dono.loja])).rows.length, 0);
});
test('ligação: recusa outro site, quem não tem sessão e outro caminho, e não diz a um particular quem está ligado', async () => {
  const m = await equipa(), ana = await m.conta('ana'), ver = (c: string, o = {}) => ligar(m, c, o).estado;
  assert.equal(await ver(m.rita.cookie, { origin: 'https://mau.exemplo' }), 403); assert.equal(await ver(''), 401); assert.equal(await ver('sessao=inventada'), 403);
  assert.equal(await ver(m.rita.cookie, { caminho: '/outro' }), 404); assert.equal(await ver(m.rita.cookie), 101);
  const bia = await m.conta('bia'), [a, b, dono] = [ana, bia, m.dono].map(p => ligar(m, p.cookie)) as [ReturnType<typeof ligar>, ReturnType<typeof ligar>, ReturnType<typeof ligar>];
  assert.deepEqual([await a.estado, await b.estado], [101, 101]); await dono.ate(e => e.tipo === 'presenca'); assert.deepEqual([a.recebidos, b.recebidos], [[], []]); assert.doesNotMatch(JSON.stringify(dono.recebidos), new RegExp(`${ana.id}|${bia.id}`));
});
test('ligação: a mensagem chega a quem está na conversa e a mais ninguém', async () => {
  const m = await equipa(), id = await m.direta(m.rita, m.rui), geral = (await m.conversas(m.dono)).find(c => c.tipo === 'geral').id;
  const [dono, rita, rui, outro] = [m.dono, m.rita, m.rui, m.outro].map(p => ligar(m, p.cookie)) as [ReturnType<typeof ligar>, ReturnType<typeof ligar>, ReturnType<typeof ligar>, ReturnType<typeof ligar>];
  await dono.ate(e => e.tipo === 'presenca' && e.ligadas.length === 3); await outro.ate(e => e.tipo === 'presenca');
  assert.equal((await m.pedir('GET', '/chat/pessoas', undefined, m.dono.cookie)).json.dados.filter((p: any) => p.ligada).length, 3);
  rita.ws.send(JSON.stringify({ tipo: 'escrever', conversa: id })); await rui.ate(e => e.tipo === 'escrever' && e.pessoa === m.rita.id);
  const { json } = await m.escrever(m.rita, id, 'a dois'); await rui.ate(e => e.mensagem?.texto === 'a dois'); await rita.ate(e => e.mensagem?.texto === 'a dois');
  await m.pedir('PUT', `/chat/conversas/${id}/lida`, { ate: json.dados.id }, m.rui.cookie); await rita.ate(e => e.tipo === 'lida' && e.ate === json.dados.id);
  await m.pedir('DELETE', `/chat/mensagens/${json.dados.id}`, undefined, m.rita.cookie); await rui.ate(e => e.tipo === 'apagada');
  await m.escrever(m.dono, geral, 'a todos'); for (const l of [dono, rita, rui]) await l.ate(e => e.mensagem?.texto === 'a todos');
  assert.ok(!JSON.stringify(dono.recebidos).includes('a dois') && !JSON.stringify(dono.recebidos).includes(id)); assert.ok(outro.recebidos.every(e => e.tipo === 'presenca' && e.ligadas.length === 1));
});
test('ligação: suspender, sair, expirar ou fechar a loja corta-a logo', async () => {
  const m = await equipa({ sinal: 0.2 }), abrir = async (p: P) => { const l = ligar(m, p.cookie); assert.equal(await l.estado, 101); return l; };
  const rita = await abrir(m.rita); await m.pedir('PUT', `/loja/colaboradores/${m.rita.id}/acesso`, { ativo: false }, m.dono.cookie); assert.equal(await rita.fechou, 4001);
  const rui = await abrir(m.rui); await new Promise(r => setTimeout(r, 700)); assert.equal(rui.ws.readyState, WebSocket.OPEN, 'os sinais mantêm-na aberta');
  await m.db.query("update sessao set expira_em = now() where conta_id = $1", [m.rui.id]); assert.equal(await rui.fechou, 4001);
  const outro = await abrir(m.outro); await m.pedir('DELETE', '/sessoes/atual', undefined, m.outro.cookie); assert.equal(await outro.fechou, 4001);
  const ze = await m.vendedor('ze', m.dono), l = await abrir(ze); await m.anexar(ze, 'imagem', PNG);
  await m.pedir('PUT', '/conta/tipo', { tipo: 'particular', fecharLoja: true }, m.dono.cookie); assert.equal(await l.fechou, 4001);
  assert.ok(!(await readdir(m.pasta)).includes(m.dono.loja)); for (const t of ['conversa', 'mensagem', 'anexo', 'participante']) assert.equal((await m.db.query(`select 1 from ${t} limit 1`)).rows.length, 0, t);
});
test('ligação: recados estranhos, grandes ou a mais fecham-na', async () => {
  const m = await equipa(), casos: [number, (ws: WebSocket) => void][] = [
    [1003, ws => ws.send('{"tipo":"mensagem","texto":"x"}')], [1003, ws => ws.send('não é json')], [1009, ws => ws.send('x'.repeat(5000))],
    [1008, ws => { for (let i = 0; i < 70; i++) ws.send(JSON.stringify({ tipo: 'escrever', conversa: UM })); }]];
  for (const [codigo, fazer] of casos) { const l = ligar(m, m.rita.cookie); await l.estado; fazer(l.ws); assert.equal(await l.fechou, codigo); }
  const muitas = Array.from({ length: 8 }, () => ligar(m, m.rui.cookie)); for (const l of muitas) assert.equal(await l.estado, 101);
  assert.equal(await ligar(m, m.rui.cookie).estado, 429);
});
