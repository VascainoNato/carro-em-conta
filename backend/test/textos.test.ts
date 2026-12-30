import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';

const RAIZ = new URL('../src/', import.meta.url);
/** Pastas sem textos para quem usa o site: SQL, endereços dos sites de anúncios e as páginas inventadas dos testes. */
const SEM_TEXTOS = /^(models|coletor|qa)\//;
/** O que não é texto: o nome de um cabeçalho e um estado guardado no banco. */
const CODIGOS = new Set(['x-relatorio-carro', 'estado-carro']);
/** Também não são textos os parâmetros e os caminhos dos endereços: "?carro=", "/carros". */
const PALAVRA = /(?<![\w/?&-])carros?(?![\w=/-])/i;

/** Os textos de um ficheiro que dizem "carro". Os nomes no código, os tipos e os comentários não contam. */
function comCarro(nome: string, codigo: string): string[] {
  const ficheiro = ts.createSourceFile(nome, codigo, ts.ScriptTarget.Latest, true), maus: string[] = [];
  const ver = (n: ts.Node) => {
    if (ts.isImportDeclaration(n) || ts.isLiteralTypeNode(n)) return;
    const texto = ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n) ? n.text : '';
    if (PALAVRA.test(texto) && !CODIGOS.has(texto)) maus.push(`${nome}:${ficheiro.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${texto.trim().slice(0, 120)}`);
    ts.forEachChild(n, ver);
  };
  ver(ficheiro);
  return maus;
}

test('o que as pessoas leem diz "veículo", e não "carro"', () => {
  const ficheiros = readdirSync(RAIZ, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.ts') && !SEM_TEXTOS.test(f));
  assert.ok(ficheiros.length > 100);
  assert.deepEqual(ficheiros.flatMap(f => comCarro(f, readFileSync(new URL(f, RAIZ), 'utf8'))), []);
});
test('o teste apanha a palavra num texto, e deixa passar o código', () => {
  assert.equal(comCarro('a.ts', "const a = 'Este carro já não está na garagem.', b = `${n} carros novos`, c = plural(n, 'carro', 'carros');").length, 4);
  assert.deepEqual(comCarro('a.ts', "type T = Pick<X, 'carro'>; const carro = `/painel/garagem?carro=${id}`; // o carro"), []);
});
