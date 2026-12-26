import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { guardar } from '../src/coletor/comparar.ts';
import { lerMotor } from '../src/config/motores.ts';
import { lerPesquisa, limparParaGuardar } from '../src/hooks/pesquisa.hook.ts';
import { pesquisar, sugerir } from '../src/services/pesquisa.service.ts';
import type { AnuncioLido } from '../src/types/anuncio.types.ts';
import type { Db } from '../src/types/db.types.ts';
import { bd } from './apoio/bd.ts';

let db: Db;
before(async () => {
  db = await bd('a');
  const titulos = ['Renault Clio 1.5 dCi Zen', 'Renault Clio 1.0 TCe', 'Renault Captur 1.0 TCe', 'Peugeot 208 1.2 PureTech', 'Peugeot 2008 1.5 BlueHDi', 'Citroën C3 1.2', 'Volkswagen Golf 2.0 TDI', 'Mercedes-Benz Classe A 1.5 CDI', 'BMW Série 1 2.0', 'Fiat 500 1.2'];
  const anuncios: AnuncioLido[] = titulos.map((titulo, i) => ({ idExterno: String(i), url: 'u', titulo, preco: 10000 + i, ano: 2020, km: 50000 + i, combustivel: 'diesel', caixa: 'manual' }));
  await guardar(db, 'a', { anuncios, completa: true, nota: null }, '2026-01-01');
});
const achar = async (t: string) => { const { filtro: f } = await pesquisar(db, t); return f && [f.marca, f.modelo, f.ano]; };

test('lê as partes do texto', () => {
  assert.deepEqual(lerPesquisa('Clio 2020 diesel até 100 000 km caixa automática'), { leituras: [{ texto: 'clio 2020', ano: null }, { texto: 'clio', ano: 2020 }], kmMax: 100000, combustivel: 'diesel', caixa: 'automatica', versao: null });
  assert.equal(lerPesquisa('golf 80 mil km').kmMax, 80000);
  assert.deepEqual(lerPesquisa('clio 1.5 dci').versao, '1.5 dci');
  assert.deepEqual(['mercedes a180', 'mercedes a250e', 'mercedes classe a 180 d', 'mercedes a 45', 'audi a4 2015'].map(t => lerPesquisa(t).leituras[0]!.texto), ['mercedes benz classe a 180', 'mercedes benz classe a 250 e', 'mercedes benz classe a 180 d', 'mercedes benz a 45', 'audi a4 2015']);
  assert.equal(lerMotor('renault megane 1.5 blue dci'), '1.5 blue dci'); assert.equal(lerMotor('tesla model 3'), null);
});
test('encontra o modelo com erros, sem acentos e com alcunhas', async () => {
  for (const [t, esperado] of [
    ['reno clio 2020', ['Renault', 'clio', 2020]], ['clio 2020 diesel', ['Renault', 'clio', 2020]], ['renaul clo', ['Renault', 'clio', null]],
    ['citroen c3', ['Citroën', 'c3', null]], ['vw golf', ['Volkswagen', 'golf', null]], ['mercedes classe a 2020', ['Mercedes-Benz', 'classe a', 2020]],
    ['mercedes benz classe a', ['Mercedes-Benz', 'classe a', null]], ['serie 1', ['BMW', 'serie 1', null]], ['clio 1.5 dci', ['Renault', 'clio', null]],
  ] as const) assert.deepEqual(await achar(t), esperado, t);
});
test('distingue o Peugeot 2008 do ano 2008', async () => {
  assert.deepEqual(await achar('peugeot 2008'), ['Peugeot', '2008', null]);
  assert.deepEqual(await achar('peugeot 2008 2020'), ['Peugeot', '2008', 2020]);
  assert.deepEqual(await achar('peugeot 208 2020'), ['Peugeot', '208', 2020]);
});
test('"rs3" não se confunde com "rs5"', async () => {
  await db.query(`insert into catalogo (marca, modelo, texto, anuncios) values ('Audi', 'a3 sportback rs3', 'audi a3 sportback rs3', 5), ('Audi', 'a5 rs5', 'audi a5 rs5', 50)`);
  assert.deepEqual((await sugerir(db, 'audi rs3'))[0]?.modelo, 'a3 sportback rs3');
  await db.query(`delete from catalogo where marca = 'Audi'`);
});
test('sugere vários modelos da marca', async () => {
  assert.deepEqual((await sugerir(db, 'renault')).map(s => s.modelo).sort(), ['captur', 'clio']);
});
test('guarda só as pesquisas sem resultado, sem contactos', async () => {
  await db.query('delete from pesquisa_sem_resultado');
  await pesquisar(db, 'clio 2020'); await pesquisar(db, 'xyzwk'); await pesquisar(db, 'xyzwk'); await pesquisar(db, 'clio 1999');
  assert.deepEqual((await db.query('select texto, vezes from pesquisa_sem_resultado order by texto')).rows, [{ texto: 'clio 1999', vezes: 1 }, { texto: 'xyzwk', vezes: 2 }]);
  assert.equal(limparParaGuardar('Clio ana@mail.pt 912 345 678'), 'clio');
});
