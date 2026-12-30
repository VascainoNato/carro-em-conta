import test from 'node:test';
import assert from 'node:assert/strict';
import type { Router } from 'express';
import { funcoesGeridas, PERMISSOES, pode } from '../src/config/permissoes.ts';
import { lojaRoutes } from '../src/routes/loja.routes.ts';
import { comContas, morada } from './apoio/contas.ts';

const UM = '7f1f9a52-6a1c-4c0e-9a59-0d4a3ce0b111';
const entrada = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 };
/** Todos os caminhos de um router, com ids verdadeiros na forma. */
const rotas = (r: Router) => r.stack.filter(l => l.route).flatMap(l => Object.keys((l.route as any).methods).map(m => ({ metodo: m.toUpperCase(), caminho: l.route!.path.replace(/:\w+/g, UM) })));

test('RBAC: a tabela é a combinada, e o que não se conhece é recusado', () => {
  assert.deepEqual([...PERMISSOES.particular].sort(), ['chat:conversar', 'consultas:proprias', 'conta:editar', 'conta:tipo', 'garagem:usar', 'mercado:ver', 'solicitacoes:fazer']);
  const vendedor = ['chat:conversar', 'chat:usar', 'consultas:proprias', 'conta:editar', 'garagem:usar', 'processos:usar', 'solicitacoes:atender'], gerente = [...vendedor, 'chat:grupos', 'colaboradores:gerir', 'consultas:loja', 'mercado:ver', 'processos:decidir', 'resumo:receber', 'stock:gerir', 'solicitacoes:gerir'];
  assert.deepEqual([...PERMISSOES.vendedor].sort(), vendedor); assert.deepEqual([...PERMISSOES.gerente].sort(), gerente.sort());
  assert.deepEqual([...PERMISSOES.lojista].sort(), [...gerente, 'colaboradores:funcoes', 'conta:tipo', 'loja:editar', 'quadro:editar'].sort());
  assert.deepEqual([funcoesGeridas('lojista'), funcoesGeridas('gerente')], [['vendedor', 'gerente'], ['vendedor']]);
  assert.equal(pode('diretor' as never, 'chat:usar'), false); assert.equal(pode('lojista', 'tudo' as never), false);
});
test('RBAC: nenhuma rota da loja abre sem sessão, a particular ou a vendedor, salvo ler o quadro e tratar dos pedidos que lhe dão', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), ana = await m.conta('ana');
  const lista = rotas(lojaRoutes({} as never));
  assert.ok(lista.length >= 5);
  const DO_VENDEDOR = ['GET /quadro', 'GET /solicitacoes/por-avaliar', `GET /solicitacoes/${UM}`, `POST /solicitacoes/${UM}/consulta`, `POST /solicitacoes/${UM}/desistir`];
  for (const r of DO_VENDEDOR) assert.ok(lista.some(l => `${l.metodo} ${l.caminho}` === r), r);
  for (const l of lista.filter(l => l.caminho.includes(UM) && DO_VENDEDOR.includes(`${l.metodo} ${l.caminho}`))) assert.equal((await m.pedir(l.metodo, `/loja${l.caminho}`, l.metodo === 'GET' ? undefined : { consulta: UM }, rita.cookie)).estado, 404, l.caminho);
  for (const { metodo, caminho } of lista) {
    const corpo = metodo === 'GET' ? undefined : {};
    assert.equal((await m.pedir(metodo, `/loja${caminho}`, corpo)).estado, 401, caminho);
    // O vendedor só lê as colunas do quadro e trata dos pedidos de clientes que lhe derem.
    const aberta = DO_VENDEDOR.includes(`${metodo} ${caminho}`);
    for (const c of aberta ? [ana.cookie] : [ana.cookie, rita.cookie]) assert.equal((await m.pedir(metodo, `/loja${caminho}`, corpo, c)).json.erro.codigo, 'SEM_PERMISSAO', `${metodo} ${caminho}`);
  }
  // O vendedor também não muda o tipo de conta nem os dados do stand.
  assert.equal((await m.pedir('PUT', '/conta/tipo', { tipo: 'particular' }, rita.cookie)).estado, 403);
  assert.equal((await m.pedir('PUT', '/conta/tipo', { tipo: 'lojista', nomeStand: 'Outro', nif: '500000000' }, rita.cookie)).estado, 403);
  assert.equal((await m.pedir('PATCH', '/conta', { nome: 'Rita Sousa' }, rita.cookie)).json.dados.nome, 'Rita Sousa');
});
test('gerente: convida, suspende e vê tudo o que os vendedores fazem, mas não mexe em gerentes, no dono nem na loja', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), gil = await m.gerente('gil', dono), eva = await m.gerente('eva', dono), rita = await m.vendedor('rita', gil);
  assert.deepEqual([gil.conta.tipo, gil.conta.stand, gil.conta.loja.id], ['gerente', null, dono.loja]);
  const { colaboradores } = (await m.pedir('GET', '/loja/colaboradores', undefined, gil.cookie)).json.dados;
  assert.deepEqual(colaboradores.map((c: any) => [c.nome, c.funcao]), [['dono', 'lojista'], ['eva', 'gerente'], ['gil', 'gerente'], ['rita', 'vendedor']]);
  const acesso = async (id: string, ativo: boolean) => (await m.pedir('PUT', `/loja/colaboradores/${id}/acesso`, { ativo }, gil.cookie)).estado;
  assert.deepEqual([await acesso(eva.id, false), await acesso(dono.id, false), await acesso(gil.id, false), await acesso(rita.id, false), await acesso(rita.id, true)], [404, 404, 404, 200, 200]);
  assert.equal((await m.pedir('PUT', `/loja/colaboradores/${rita.id}/funcao`, { funcao: 'gerente' }, gil.cookie)).json.erro.codigo, 'SEM_PERMISSAO');
  assert.equal((await m.pedir('PUT', '/conta/tipo', { tipo: 'lojista', nomeStand: 'Outro', nif: '500000000' }, gil.cookie)).estado, 403);
  const doDono = (await m.pedir('POST', '/conta/consultas', { entrada }, dono.cookie)).json.dados.id;
  assert.equal((await m.pedir('GET', `/conta/consultas/${doDono}`, undefined, gil.cookie)).estado, 200);
  assert.equal((await m.pedir('GET', `/conta/consultas/${doDono}/acessos`, undefined, dono.cookie)).json.dados.responsavel, 'Auto dono', 'os gerentes também a veem');
});
test('gerente: não convida outros nem troca o convite que o dono enviou a um', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), gil = await m.gerente('gil', dono), convidar = (corpo: object, c: string) => m.pedir('POST', '/loja/convites', corpo, c);
  assert.equal((await convidar({ email: 'ze@exemplo.pt', funcao: 'gerente' }, gil.cookie)).json.erro.codigo, 'SEM_PERMISSAO');
  assert.equal((await convidar({ email: 'ze@exemplo.pt', funcao: 'lojista' }, dono.cookie)).json.erro.campos[0].campo, 'funcao');
  const { id, funcao } = (await convidar({ email: 'ze@exemplo.pt', funcao: 'gerente' }, dono.cookie)).json.dados, token = m.tokenDe('ze@exemplo.pt');
  assert.equal(funcao, 'gerente'); assert.match(m.emails.at(-1)!.texto, /ser gerente da loja Auto dono/);
  await m.db.query("update convite set enviado_em = now() - interval '2 minutes'");
  assert.equal((await convidar({ email: 'ze@exemplo.pt' }, gil.cookie)).json.erro.campos[0].campo, 'email');
  assert.equal((await m.pedir('DELETE', `/loja/convites/${id}`, undefined, gil.cookie)).estado, 404);
  assert.deepEqual((await m.pedir('POST', '/convites/ver', { token })).json.dados.funcao, 'gerente', 'o link do dono continua a servir');
  // O nome é o de quem convidou, e não sempre o do dono.
  await convidar({ email: 'rui@exemplo.pt' }, gil.cookie);
  assert.equal((await m.pedir('POST', '/convites/ver', { token: m.tokenDe('rui@exemplo.pt') })).json.dados.convidadoPor, 'gil');
});
test('função: só o dono a muda, na própria loja, e vale logo', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), outro = await m.lojista('outro'), rita = await m.vendedor('rita', dono);
  const mudar = async (id: string, funcao: string, c = dono.cookie) => (await m.pedir('PUT', `/loja/colaboradores/${id}/funcao`, { funcao }, c)).estado, equipa = async () => (await m.pedir('GET', '/loja/colaboradores', undefined, rita.cookie)).estado;
  assert.deepEqual([await mudar(rita.id, 'gerente', outro.cookie), await mudar(dono.id, 'vendedor'), await mudar(rita.id, 'lojista'), await equipa()], [404, 404, 400, 403]);
  assert.deepEqual([await mudar(rita.id, 'gerente'), await equipa(), await mudar(rita.id, 'vendedor'), await equipa()], [200, 200, 200, 403]);
});
test('convite: do email à conta de vendedor, dentro da loja certa', async () => {
  const m = await comContas(), dono = await m.lojista('dono');
  const c = await m.pedir('POST', '/loja/convites', { email: ' Rita@Exemplo.pt ' }, dono.cookie);
  assert.equal(c.json.dados.email, 'rita@exemplo.pt');
  const token = m.tokenDe('rita@exemplo.pt');
  assert.ok(!JSON.stringify([c.json, (await m.db.query('select * from convite')).rows]).includes(token), 'o token só existe no email');
  const v = await m.pedir('POST', '/convites/ver', { token });
  assert.deepEqual([v.json.dados.loja, v.json.dados.convidadoPor, v.json.dados.email], ['Auto dono', 'dono', 'rita@exemplo.pt']);
  // O email é o do convite, mesmo que se escreva outro.
  const r = await m.pedir('POST', '/convites/aceitar', { token, email: 'outro@exemplo.pt', nome: 'Rita', morada, aceitaTermos: true });
  assert.equal(r.json.dados.email, 'rita@exemplo.pt');
  assert.equal((await m.pedir('GET', '/conta', undefined, r.cookie)).json.dados.nome, 'Rita');
  assert.deepEqual([r.json.dados.tipo, r.json.dados.loja, r.json.dados.stand], ['vendedor', { id: dono.loja, nome: 'Auto dono' }, null]);
  assert.equal((await m.pedir('POST', '/convites/ver', { token })).estado, 404);
  const { colaboradores, convites } = (await m.pedir('GET', '/loja/colaboradores', undefined, dono.cookie)).json.dados;
  assert.deepEqual(colaboradores.map((x: any) => [x.nome, x.funcao, x.suspenso]), [['dono', 'lojista', false], ['Rita', 'vendedor', false]]); assert.deepEqual(convites, []);
});
test('convite: cancelado, expirado, trocado ou para quem já tem conta não serve', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), outro = await m.lojista('outro'), ana = await m.conta('ana');
  const convidar = (email: string, c = dono.cookie) => m.pedir('POST', '/loja/convites', { email }, c), ver = async (token: string) => (await m.pedir('POST', '/convites/ver', { token })).estado;
  assert.equal((await convidar(ana.email)).json.erro.campos[0].campo, 'email');
  const { json } = await convidar('rita@exemplo.pt'), primeiro = m.tokenDe('rita@exemplo.pt');
  assert.equal((await convidar('rita@exemplo.pt')).json.erro.codigo, 'DEMASIADOS_PEDIDOS');
  assert.equal((await m.pedir('DELETE', `/loja/convites/${json.dados.id}`, undefined, outro.cookie)).estado, 404); assert.equal(await ver(primeiro), 200);
  await m.db.query("update convite set enviado_em = now() - interval '2 minutes'");
  await convidar('rita@exemplo.pt'); const segundo = m.tokenDe('rita@exemplo.pt');
  assert.notEqual(primeiro, segundo); assert.equal(await ver(primeiro), 404); assert.equal(await ver(segundo), 200);
  await m.pedir('DELETE', `/loja/convites/${json.dados.id}`, undefined, dono.cookie);
  assert.equal((await m.pedir('POST', '/convites/aceitar', { token: segundo, nome: 'Rita', morada, aceitaTermos: true })).json.erro.codigo, 'NAO_ENCONTRADO');
  assert.equal((await m.db.query("select 1 from conta where email = 'rita@exemplo.pt'")).rows.length, 0);
  await convidar('ze@exemplo.pt'); await m.db.query("update convite set expira_em = now() - interval '1 minute' where email = 'ze@exemplo.pt'");
  assert.equal(await ver(m.tokenDe('ze@exemplo.pt')), 404);
});
test('convite: o mesmo, confirmado duas vezes ao mesmo tempo, cria uma só conta', async () => {
  const m = await comContas(), dono = await m.lojista('dono');
  await m.pedir('POST', '/loja/convites', { email: 'rita@exemplo.pt' }, dono.cookie);
  const corpo = { token: m.tokenDe('rita@exemplo.pt'), nome: 'Rita', morada, aceitaTermos: true };
  const r = await Promise.all([1, 2].map(() => m.pedir('POST', '/convites/aceitar', corpo)));
  assert.deepEqual(r.map(x => x.estado).sort(), [200, 404]);
  assert.equal((await m.db.query("select 1 from conta where tipo = 'vendedor'")).rows.length, 1);
});
test('convite: pede só os dados da pessoa, e quem entrou por ele volta a entrar com um código', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), email = 'rita@exemplo.pt';
  await m.pedir('POST', '/loja/convites', { email }, dono.cookie);
  const aceitar = (extra: object) => m.pedir('POST', '/convites/aceitar', { token: m.tokenDe(email), nome: 'Rita', morada, aceitaTermos: true, ...extra });
  // Um pedido incompleto não gasta o convite, e o que é da loja não se aceita da pessoa.
  assert.deepEqual((await aceitar({ aceitaTermos: false })).json.erro.campos.map((c: any) => c.campo), ['aceitaTermos']);
  const { json } = await aceitar({ nomeStand: 'Outro', nif: '500000000' });
  assert.deepEqual([json.dados.tipo, json.dados.stand, json.dados.loja.id], ['vendedor', null, dono.loja]);
  assert.equal(m.emails.filter(e => e.para === email).length, 1, 'não envia um código');
  const p = await m.pedir('POST', '/sessoes/codigos', { email });
  assert.equal((await m.pedir('POST', '/sessoes', { entradaId: p.json.dados.entradaId, codigo: m.codigoDe(email) })).json.dados.tipo, 'vendedor');
});
test('convite: a mensagem não culpa o email quando é o serviço que recusa', async () => {
  for (const [responseCode, texto] of [[550, /Não é possível enviar emails/], [421, /Tente novamente/]] as const) {
    const m = await comContas({ correio: { enviar: async () => { throw Object.assign(new Error('x'), { code: 'EMESSAGE', responseCode }); } } }), dono = await m.lojista('dono');
    assert.match((await m.pedir('POST', '/loja/convites', { email: 'rita@exemplo.pt' }, dono.cookie)).json.erro.mensagem, texto);
  }
});
test('convite: se o email falhar, não fica nenhum por aceitar', async () => {
  const m = await comContas({ correio: { enviar: async () => { throw Object.assign(new Error('x'), { code: 'EENVELOPE' }); } } }), dono = await m.lojista('dono');
  assert.equal((await m.pedir('POST', '/loja/convites', { email: 'rita@exemplo.pt' }, dono.cookie)).estado, 503);
  assert.deepEqual((await m.pedir('GET', '/loja/colaboradores', undefined, dono.cookie)).json.dados.convites, []);
});
test('suspender: a sessão acaba logo, o aviso só vem depois do código certo, e reativar devolve o acesso', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), outro = await m.lojista('outro'), rita = await m.vendedor('rita', dono);
  const acesso = (id: string, ativo: boolean, c = dono.cookie) => m.pedir('PUT', `/loja/colaboradores/${id}/acesso`, { ativo }, c);
  assert.equal((await acesso(rita.id, false, outro.cookie)).estado, 404); assert.equal((await acesso(dono.id, false)).estado, 404);
  assert.equal((await m.pedir('GET', '/conta', undefined, rita.cookie)).estado, 200);
  await acesso(rita.id, false);
  assert.equal((await m.pedir('GET', '/conta', undefined, rita.cookie)).estado, 401);
  const entrar = async () => {
    await m.db.query("update entrada set criada_em = criada_em - interval '2 minutes', minuto = minuto - 100");
    const p = await m.pedir('POST', '/sessoes/codigos', { email: rita.email }), codigo = m.codigoDe(rita.email), mau = codigo === '000000' ? '111111' : '000000';
    return { mau: await m.pedir('POST', '/sessoes', { entradaId: p.json.dados.entradaId, codigo: mau }), bom: await m.pedir('POST', '/sessoes', { entradaId: p.json.dados.entradaId, codigo }) };
  };
  const s = await entrar();
  assert.equal(s.mau.json.erro.codigo, 'CODIGO_INVALIDO'); assert.equal(s.bom.json.erro.codigo, 'ACESSO_SUSPENSO'); assert.match(s.bom.json.erro.mensagem, /Auto dono/); assert.equal(s.bom.cookie, '');
  // Uma sessão que sobrasse também não abria nada.
  assert.equal((await m.pedir('GET', '/conta', undefined, await m.abrirSessao(rita.id, 'sobra'))).estado, 401);
  await acesso(rita.id, true);
  assert.equal((await entrar()).bom.estado, 200);
});
test('consultas da loja: o lojista vê e abre as da equipa, ninguém vê as de outra loja', async () => {
  const m = await comContas(), ana = await m.conta('ana');
  const antiga = (await m.pedir('POST', '/conta/consultas', { entrada }, ana.cookie)).json.dados.id;
  await m.pedir('PUT', '/conta/tipo', { tipo: 'lojista', nomeStand: 'Auto Ana', nif: '501964843' }, ana.cookie);
  const outro = await m.lojista('outro'), rita = await m.vendedor('rita', ana), rui = await m.vendedor('rui', ana);
  const dela = (await m.pedir('POST', '/conta/consultas', { entrada }, rita.cookie)).json.dados.id;
  const daAna = (await m.pedir('POST', '/conta/consultas', { entrada: { ...entrada, km: 1000 } }, ana.cookie)).json.dados.id;
  const lista = await m.pedir('GET', '/loja/consultas', undefined, ana.cookie);
  assert.deepEqual(lista.json.dados.map((c: any) => [c.id, c.autor.nome]), [[daAna, 'ana'], [dela, 'rita']]); assert.equal(lista.json.meta.total, 2);
  assert.ok(!lista.json.dados.some((c: any) => c.id === antiga), 'a de antes da loja é privada');
  assert.deepEqual((await m.pedir('GET', `/loja/consultas?colaborador=${rita.id}`, undefined, ana.cookie)).json.dados.map((c: any) => c.id), [dela]);
  const abrir = async (id: string, c: string) => (await m.pedir('GET', `/conta/consultas/${id}`, undefined, c)).estado;
  assert.equal(await abrir(dela, ana.cookie), 200);
  for (const [id, c] of [[dela, outro.cookie], [dela, rui.cookie], [daAna, rita.cookie]] as const) assert.equal(await abrir(id, c), 404);
  assert.deepEqual((await m.pedir('GET', '/loja/consultas', undefined, outro.cookie)).json.dados, []);
  // Ver não é poder apagar.
  await m.pedir('DELETE', `/conta/consultas/${dela}`, undefined, ana.cookie); assert.equal(await abrir(dela, rita.cookie), 200);
});
test('fechar a loja pede confirmação e deixa a equipa com a conta e as consultas', async () => {
  for (const fechar of ['tipo', 'conta'] as const) {
    const m = await comContas(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), rui = await m.gerente('rui', dono);
    await m.pedir('POST', '/conta/consultas', { entrada }, rita.cookie);
    await m.pedir('PUT', `/loja/colaboradores/${rui.id}/acesso`, { ativo: false }, dono.cookie);
    const pedir = (sim: boolean) => fechar === 'tipo' ? m.pedir('PUT', '/conta/tipo', { tipo: 'particular', ...(sim && { fecharLoja: true }) }, dono.cookie) : m.pedir('DELETE', `/conta${sim ? '?fecharLoja=sim' : ''}`, undefined, dono.cookie);
    assert.equal((await pedir(false)).json.erro.codigo, 'LOJA_COM_EQUIPA');
    assert.equal((await pedir(true)).estado, 200);
    const { dados } = (await m.pedir('GET', '/conta', undefined, rita.cookie)).json;
    assert.deepEqual([dados.tipo, dados.loja], ['particular', null]);
    assert.equal((await m.pedir('GET', '/conta/consultas', undefined, rita.cookie)).json.dados.length, 1);
    assert.equal((await m.db.query('select 1 from conta where suspensa_em is not null')).rows.length, 0);
    assert.equal((await m.db.query('select 1 from conta where loja_id is not null')).rows.length, 0);
    for (const t of ['loja', 'convite', 'notificacao']) assert.equal((await m.db.query(`select 1 from ${t}`)).rows.length, 0, t);
  }
});
test('não há palavra-passe: as rotas dela não existem, e nada dela sai da API nem fica no banco', async () => {
  const m = await comContas(), ana = await m.conta('ana');
  assert.equal((await m.pedir('POST', '/sessoes/senha', { email: ana.email, senha: 'x' })).estado, 404);
  assert.equal((await m.pedir('PUT', '/conta/senha', { senha: 'x' }, ana.cookie)).estado, 404);
  assert.ok(!('temSenha' in (await m.pedir('GET', '/conta', undefined, ana.cookie)).json.dados));
  assert.equal((await m.db.query("select 1 from information_schema.columns where column_name in ('senha_hash', 'por_codigo')")).rows.length, 0);
});
