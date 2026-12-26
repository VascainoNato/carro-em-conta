import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarConcelhos } from '../src/coletor/concelhos.ts';
import { encontrarConcelho } from '../src/hooks/morada.hook.ts';
import { listarConcelhos } from '../src/models/concelho.model.ts';
import { criarMoradas } from '../src/moradas/geoapi.ts';
import { procurarCodigoPostal } from '../src/services/morada.service.ts';
import { bd } from './apoio/bd.ts';

const FLORES = { Distrito: 'Porto', Concelho: 'Porto', Localidade: 'Porto', partes: [{ 'Artéria': 'Rua Flores' }, { 'Artéria': 'Rua Flores' }, { 'Artéria': '' }], pontos: [] };
/** Fonte falsa. Guarda os endereços pedidos. */
const fonte = (corpo: unknown, estado = 200) => {
  const urls: string[] = [];
  return { urls, moradas: criarMoradas((async (u: any) => { urls.push(String(u)); return Response.json(corpo, { status: estado }); }) as typeof fetch) };
};
const montar = async () => { const db = await bd(); await carregarConcelhos(db); return db; };

test('traz a morada e à segunda vez já não pergunta à fonte externa', async () => {
  const db = await montar(), { urls, moradas } = fonte(FLORES);
  const esperado = { codigoPostal: '4050-262', localidade: 'Porto', concelho: { codigo: '1312', nome: 'Porto', distrito: 'Porto' }, ruas: ['Rua Flores'] };
  assert.deepEqual(await procurarCodigoPostal(db, moradas, '4050-262'), esperado);
  assert.deepEqual(await procurarCodigoPostal(db, moradas, '4050-262'), esperado);
  assert.deepEqual(urls, ['https://json.geoapi.pt/cp/4050-262?json=1']);
});
test('encontra o concelho certo quando a fonte o escreve de outra forma', async () => {
  const l = await listarConcelhos(await montar()), ver = (concelho: string, distrito: string) => encontrarConcelho({ concelho, distrito }, l)?.codigo;
  assert.deepEqual([ver('Lagoa (São Miguel)', 'Ilha de São Miguel'), ver('Lagoa (Algarve)', 'Faro'), ver('Calheta (São Jorge)', 'Ilha de São Jorge'), ver('Calheta (Madeira)', 'Ilha da Madeira'), ver('Montemor-o-Novo', 'Évora')], ['4201', '0806', '4501', '3101', '0706']);
  assert.deepEqual([ver('Atlântida', 'Porto'), ver('Porto', 'Lisboa'), ver('Porto', 'Marte')], [undefined, undefined, undefined]);
});
test('a localidade fica com o nome oficial quando é a sede do concelho', async () => {
  const m = await procurarCodigoPostal(await montar(), fonte({ ...FLORES, Distrito: 'Évora', Concelho: 'Montemor-o-Novo', Localidade: 'Montemor-O-Novo' }).moradas, '7050-001');
  assert.equal(m.localidade, 'Montemor-o-Novo');
});
test('código que não existe, fonte em baixo ou resposta diferente: a pessoa escreve à mão e nada fica guardado', async t => {
  t.mock.method(console, 'error', () => {});
  const db = await montar();
  const erro = async (corpo: unknown, estado?: number) => procurarCodigoPostal(db, fonte(corpo, estado).moradas, '4050-262').then(() => null, e => [e.estado, e.codigo]);
  assert.deepEqual([await erro({ erro: 'x' }, 404), await erro({}, 429), await erro({ outro: 1 }), await erro({ ...FLORES, Concelho: 'Atlântida' })],
    [[404, 'NAO_ENCONTRADO'], [503, 'SERVICO_INDISPONIVEL'], [503, 'SERVICO_INDISPONIVEL'], [404, 'NAO_ENCONTRADO']]);
  assert.equal(Number((await db.query('select count(*) n from codigo_postal')).rows[0].n), 0);
});
