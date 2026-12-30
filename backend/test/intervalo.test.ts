import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarIntervalo, avisoLargo, larguraAnos } from '../src/hooks/intervalo.hook.ts';
import { ligarCache } from '../src/hooks/cache.hook.ts';
import { avaliacaoSchema } from '../src/schemas/avaliacao.schema.ts';
import { filtroSchema } from '../src/schemas/mercado.schema.ts';
import { avaliar } from '../src/services/avaliacao.service.ts';
import { comparar, mercado } from '../src/services/mercado.service.ts';
import type { EntradaAvaliacao } from '../src/types/avaliacao.types.ts';
import { bd } from './apoio/bd.ts';

const base = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80_000 } as const;
const le = (x: object) => avaliacaoSchema.safeParse({ ...base, ...x });
const campos = (x: object) => { const r = le(x); return r.success ? [] : r.error.issues.map(i => i.path[0]); };

test('pedido: valor exato ou intervalo, com um lado em aberto, e nunca os dois', () => {
  assert.deepEqual(campos({}), []);
  assert.deepEqual(campos({ ano: null, anoMin: 2018 }), []); assert.deepEqual(campos({ km: null, kmMax: 100_000 }), []); assert.deepEqual(campos({ modelo: null }), []);
  assert.deepEqual(campos({ ano: null }), ['ano']); assert.deepEqual(campos({ km: undefined }), []); assert.deepEqual(campos({ km: null }), [], 'os km são opcionais');
  assert.deepEqual(campos({ modelo: undefined }), ['modelo'], 'um campo esquecido não alarga a pesquisa');
  assert.deepEqual(campos({ ano: null, anoMin: 2020, anoMax: 2018 }), ['anoMax']); assert.deepEqual(campos({ precoMin: 9, precoMax: 8 }), ['precoMax']);
  assert.deepEqual(campos({ anoMin: 2018 }), ['ano']); assert.deepEqual(campos({ preco: 1, precoMax: 8 }), ['preco']);
  assert.ok(!('anoMin' in le({ anoMin: null }).data!), 'um limite vazio não fica no pedido');
  assert.equal(filtroSchema.safeParse({ marca: 'a', anoMin: '2020', anoMax: '2018' }).success, false);
});
test('intervalo largo: 8 anos avisam, 7 não', () => {
  assert.deepEqual([larguraAnos(2014, 2021, 2026), larguraAnos(2020, null, 2026), larguraAnos(null, 2000, 2026)], [8, 7, 51]);
  assert.equal(avisoLargo(2015, 2021, 2026), null); assert.equal(avisoLargo(2020, null, 2026), null); assert.equal(avisoLargo(null, null, 2026), null);
  assert.match(avisoLargo(2014, 2021, 2026)!, /de 2014 a 2021 \(8 anos\)\. .*discrepâncias/);
  assert.match(avisoLargo(2019, null, 2026)!, /veículos desde 2019\./); assert.match(avisoLargo(null, 2015, 2026)!, /veículos até 2015\./);
});
test('intervalo de preço: dentro, abaixo e acima, a vender e a comprar', () => {
  const p = { baixo: 9000, mercado: 10_000, alto: 11_000, media: 10_000 }, valores = [8000, 9000, 10_000, 11_000, 12_000];
  const v = (precoMin: number | null, precoMax: number | null, operacao: 'comprar' | 'vender' = 'vender') => { const r = avaliarIntervalo({ operacao, precoMin, precoMax }, p, valores); return r && [r.codigo, r.mensagem, r.diferenca, r.dentro]; };
  assert.equal(v(null, null), null);
  assert.deepEqual(v(9500, 11_000), ['cabe-no-mercado', 'Dentro do intervalo que pretende', 0, 2]);
  assert.deepEqual(v(10_500, 12_000), ['apertado', 'O seu intervalo está acima do mercado', -500, 2]);
  assert.deepEqual(v(12_000, null), ['dificil', 'O seu intervalo está acima do mercado', -2000, 1]);
  assert.deepEqual(v(7000, 8000), ['cabe-no-mercado', 'Pode pedir mais', 2000, 1]);
  assert.deepEqual(v(null, 10_000, 'comprar'), ['cabe-no-mercado', 'Dentro do seu orçamento', 0, 3]);
  assert.deepEqual(v(null, 9500, 'comprar'), ['apertado', 'Só os mais baratos cabem no orçamento', 500, 2]);
  assert.deepEqual(v(null, 8000, 'comprar'), ['caro', 'Acima do seu orçamento', 2000, 1]);
  assert.deepEqual(v(11_000, 12_000, 'comprar'), ['bom-preco', 'Abaixo do seu orçamento', -1000, 2]);
});

/** Por cada ano de 2010 a 2021: 2 Clio e 2 Megane, com 10.000 km por cada ano de idade. O Megane custa mais 5000 €. E 1 Zoe. */
async function comRenault() {
  const db = await bd('f');
  await db.query(`insert into anuncio (fonte_id, id_externo, url, titulo, marca, modelo, ano, km, preco_inicial, preco_atual, estado, primeira_vez, ultima_vez, verificado_em)
    select f.id, m || a || i, 'https://x.pt/' || m || a || i, 'Renault', 'Renault', m, a, (2022 - a) * 10000 + i, p, p, 'ativo', now(), now(), now()
    from fonte f, generate_series(2010, 2021) a, generate_series(1, 2) i, unnest(array['clio', 'megane', 'zoe']) m, lateral (select (a - 2000) * 1000 + case when m = 'clio' then 0 else 5000 end + i * 10 p) x where m <> 'zoe' or (a = 2020 and i = 1)`);
  const ver = (x: Partial<EntradaAvaliacao>) => avaliar(db, { ...base, preco: null, reparacao: 0, ...x });
  return { db, ver };
}
test('o intervalo é respeitado: não se alarga, nem com poucos carros', async () => {
  const { ver } = await comRenault();
  const v = await ver({ ano: null, anoMin: 2018, anoMax: 2020, km: null, kmMax: 30_002 });
  assert.deepEqual([v.parecidos, v.criterio], [4, { anoMin: 2018, anoMax: 2020, kmMin: null, kmMax: 30_002 }]);
  assert.deepEqual(v.veiculos.map(c => c.preco), [19_010, 19_020, 20_010, 20_020], 'do mais barato para o mais caro');
  assert.ok(v.avisos.some(a => /dentro do intervalo que indicou/.test(a))); assert.ok(!v.avisos.some(a => /Alargámos|semelhantes têm/.test(a)));
  const poucos = await ver({ ano: null, anoMin: 2021, km: null, kmMin: 0 });
  assert.deepEqual([poucos.parecidos, poucos.precos], [2, null]); assert.ok(poucos.avisos.some(a => /Alargue-o/.test(a)));
});
test('só se alarga o que é exato', async () => {
  const { ver } = await comRenault(), v = await ver({ ano: null, anoMin: 2015, anoMax: 2016, km: 10_000 });
  assert.deepEqual([v.criterio.anoMin, v.criterio.anoMax, v.criterio.kmMax], [2015, 2016, 90_000]);
  assert.ok(v.avisos.some(a => /^Alargámos os quilómetros para/.test(a)));
});
test('intervalo largo: o aviso vem no resultado e o gráfico só tem os anos pedidos', async () => {
  const { ver } = await comRenault(), v = await ver({ modelo: null, ano: null, anoMin: 2012, anoMax: 2019, km: null, kmMin: 0 });
  assert.match(v.avisos[0]!, /de 2012 a 2019 \(8 anos\)/); assert.deepEqual([v.porAno[0]!.ano, v.porAno.at(-1)!.ano], [2012, 2019]);
  assert.ok(!(await ver({ ano: null, anoMin: 2012, anoMax: 2018, km: null, kmMin: 0 })).avisos.some(a => /tão largo/.test(a)));
});
test('todos os modelos: um preço para a marca e outro para cada modelo com carros suficientes', async () => {
  const { ver } = await comRenault(), v = await ver({ modelo: null, ano: null, anoMin: 2019, anoMax: 2020, km: null, kmMin: 0 });
  assert.equal(v.parecidos, 9); assert.deepEqual(v.porModelo, [{ modelo: 'clio', mediana: 19_515, anuncios: 4 }, { modelo: 'megane', mediana: 24_515, anuncios: 4 }]);
  assert.ok(v.avisos.some(a => /junta modelos diferentes/.test(a))); assert.deepEqual((await ver({})).porModelo, []);
});
test('orçamento: os carros que cabem nele vêm primeiro', async () => {
  const { ver } = await comRenault(), v = await ver({ ano: null, anoMin: 2015, anoMax: 2018, km: null, kmMin: 0, precoMin: 17_000, precoMax: 18_015 });
  assert.deepEqual([v.intervalo?.dentro, v.analise, v.veiculos.slice(0, 4).map(c => c.preco)], [3, null, [17_010, 17_020, 18_010, 15_010]]);
});
test('mercado: intervalos, todos os modelos e km próximos, sem se misturarem na cache', async () => {
  const { db } = await comRenault(); ligarCache(db);
  const n = async (x: object) => (await mercado(db, { marca: 'renault', modelo: 'clio', ...x })).resumo.anuncios;
  assert.deepEqual([await n({}), await n({ anoMin: 2020 }), await n({ anoMax: 2011 }), await n({ anoMin: 2015, anoMax: 2016 }), await n({ modelo: null }), await n({ km: 50_000 }), await n({ kmMax: 10_002 })], [24, 4, 4, 4, 49, 8, 2]);
  const [m] = await comparar(db, [{ marca: 'renault', modelo: null, anoMin: 2020 }]);
  assert.equal(m!.resumo.anuncios, 9); assert.equal(m!.meta.todosOsAnos, false); assert.equal(m!.porAno.length, 12, 'o gráfico mostra também os outros anos');
});
