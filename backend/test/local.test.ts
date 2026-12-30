import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarConcelhos } from '../src/coletor/concelhos.ts';
import { localDaMorada } from '../src/hooks/local.hook.ts';
import { criarMoradas } from '../src/moradas/geoapi.ts';
import { gravarCodigoPostal } from '../src/models/codigoPostal.model.ts';
import { localDaConta } from '../src/services/morada.service.ts';
import type { LocalPostal, Porta, Precisao } from '../src/types/local.types.ts';
import { bd } from './apoio/bd.ts';

const porta = (rua: string, numero: string, n: number): Porta => ({ rua, numero, ponto: [41 + n / 1000, -8] });
const PORTAS = [porta('R D AFONSO HENRIQUES', '9', 1), porta('R D AFONSO HENRIQUES', '15', 2), porta('R 25 DE ABRIL', '12A', 3), porta('PC CONDE', '4', 4)], POSTAL: LocalPostal = { centro: [41.5, -8], centroDe: 'postal', portas: PORTAS };
const ver = (morada: string, local = POSTAL, maxima: Precisao = 'porta', aceita = () => true) => { const l = localDaMorada(morada, local, maxima, aceita); return [l.precisao, l.ponto?.[0]]; };

test('encontra a porta, mesmo com o nome da rua escrito de outra forma', () => {
  assert.deepEqual([ver('Rua Dom Afonso Henriques, 9, 2.º esq.'), ver('R. D. Afonso Henriques nº 15'), ver('Rua 25 de Abril, 12'), ver('Praça do Conde 4')], [['porta', 41.001], ['porta', 41.002], ['porta', 41.003], ['porta', 41.004]]);
});
test('sem a porta desce um nível de cada vez, até ao concelho', () => {
  assert.deepEqual([ver('Rua Dom Afonso Henriques, 14'), ver('Rua 25 de Abril'), ver('Rua que não existe, 9')], [['rua', 41.002], ['rua', 41.003], ['postal', 41.5]]);
  assert.deepEqual([ver('Rua X', { centro: [41.6, -8], centroDe: 'zona', portas: [] }), ver('Rua X', { centro: null, centroDe: null, portas: [] })], [['zona', 41.6], ['concelho', undefined]]);
});
test('a precisão máxima manda, e um ponto fora do sítio não serve', () => {
  const m = 'Rua Dom Afonso Henriques, 9'; assert.deepEqual([ver(m, POSTAL, 'postal'), ver(m, POSTAL, 'zona'), ver(m, POSTAL, 'concelho'), ver(m, POSTAL, 'porta', () => false)], [['postal', 41.5], ['concelho', undefined], ['concelho', undefined], ['concelho', undefined]]);
});

const MORADA = { rua: 'Rua Flores, 7', codigoPostal: '4050-262', localidade: 'Porto', concelho: { codigo: '1312', nome: 'Porto', distrito: 'Porto' } }, BASE = { Distrito: 'Porto', Concelho: 'Porto', Localidade: 'Porto', partes: [] };
async function montar(responder: (url: string) => Response) {
  const db = await bd(), urls: string[] = []; await carregarConcelhos(db); await gravarCodigoPostal(db, { codigoPostal: MORADA.codigoPostal, localidade: 'Porto', concelho: MORADA.concelho, ruas: [] });
  return { urls, local: () => localDaConta(db, criarMoradas((async (u: any) => { urls.push(String(u)); return responder(String(u)); }) as typeof fetch), MORADA) };
}
test('só o código postal sai do servidor, e à segunda vez já não se pergunta', async () => {
  const m = await montar(() => Response.json({ ...BASE, centro: [41.144, -8.613], pontos: [{ rua: 'R FLORES', casa: '7', coordenadas: [41.143, -8.612] }, { rua: 'estragado' }] }));
  assert.deepEqual([await m.local(), await m.local()], Array(2).fill({ precisao: 'porta', ponto: [41.143, -8.612] })); assert.deepEqual(m.urls.toSorted(), ['https://json.geoapi.pt/cp/4050-262?json=1', 'https://json.geoapi.pt/cp/4050?json=1'].toSorted());
});
test('sem o centro do código usa o dos 4 primeiros dígitos, e com a fonte em baixo fica no concelho sem guardar nada', async t => {
  t.mock.method(console, 'error', () => {});
  const m = await montar(u => Response.json(u.includes('4050-262') ? { ...BASE, pontos: [] } : { centro: [41.15, -8.61] })); assert.deepEqual(await m.local(), { precisao: 'zona', ponto: [41.15, -8.61] });
  let baixo = true; const n = await montar(() => (baixo ? new Response('', { status: 500 }) : Response.json({ ...BASE, centro: [41.144, -8.613], pontos: [] }))); assert.deepEqual(await n.local(), { precisao: 'concelho', ponto: null }); baixo = false; assert.equal((await n.local()).precisao, 'postal');
  const longe = await montar(() => Response.json({ ...BASE, centro: [37.01, -7.93], pontos: [] })); assert.equal((await longe.local()).precisao, 'concelho');
});
