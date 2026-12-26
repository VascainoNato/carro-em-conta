import test from 'node:test';
import assert from 'node:assert/strict';
import { extrairListagem } from '../src/coletor/extrair.ts';
import { fontes, fontesDoAmbiente, fontesSimuladas, SERVIDOR_MOCK } from '../src/coletor/fontes.ts';
import { INICIO, SITES, simularMercado } from '../src/qa/gerador.ts';
import { paginaListagem } from '../src/qa/paginas.ts';

test('em QA nenhuma fonte aponta para um site real', () => {
  assert.equal(fontesDoAmbiente('real'), fontes);
  assert.ok(fontes.every(f => f.autorizacaoRef === null), 'os sites reais continuam por autorizar');
  for (const f of fontesDoAmbiente('qa')) {
    assert.match(f.nome, /_mock$/); assert.match(f.autorizacaoRef!, /^SIM-/);
    assert.ok(f.listagens.every(l => l.startsWith(SERVIDOR_MOCK)));
  }
});
test('o leitor recupera todos os campos das páginas simuladas', () => {
  const [dia] = [...simularMercado(INICIO)];
  const { carros } = dia!;
  for (const [i, site] of SITES.entries()) {
    const esperados = carros.filter(c => c.site === site).slice(0, 40);
    const lidos = extrairListagem(paginaListagem(esperados, 1), SERVIDOR_MOCK, fontesSimuladas[i]!.linkAnuncio);
    assert.deepEqual(lidos.map(l => [l.idExterno, l.titulo, l.preco, l.ano, l.km]), esperados.map(c => [c.id, c.titulo, c.preco, c.ano, c.km]));
    assert.ok(lidos.every(l => l.combustivel && l.caixa));
  }
});
