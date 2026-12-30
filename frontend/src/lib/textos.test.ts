import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

const RAIZ = join(process.cwd(), "src"), /** Os parâmetros dos endereços, como "?carro=", não contam. */ PALAVRA = /(?<![\p{L}\d_?&])carros?(?![\p{L}\d_=])/iu;
/** Um código, um endereço, uma classe ou uma chave: sem espaços nem maiúsculas, ninguém o lê. */
const TECNICO = /^[\w\-./?=&:#${}[\]()@,*|\\^+]*$/;
/** Dizem de onde vêm os dados: hoje só há anúncios de carros, e "veículos" prometia o que ainda não há. */
const PERMITIDAS = [/anúncios de carros/];

function textosDe(ficheiro: string): { linha: number; texto: string }[] {
  const fonte = ts.createSourceFile(ficheiro, readFileSync(ficheiro, "utf8"), ts.ScriptTarget.Latest, true, ficheiro.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS), saida: { linha: number; texto: string }[] = [];
  const ver = (n: ts.Node) => {
    if (ts.isImportDeclaration(n) || ts.isTypeNode(n)) return;
    if (ts.isJsxAttribute(n) && ["className", "href", "id", "key", "data-tom"].includes(n.name.getText())) return;
    const texto = ts.isJsxText(n) || ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) ? n.text.replace(/\s+/g, " ").trim() : "";
    const chave = ts.isStringLiteralLike(n) && (ts.isPropertyAssignment(n.parent) && n.parent.name === n);
    if (PALAVRA.test(texto) && !chave && !(TECNICO.test(texto) && texto === texto.toLowerCase() && !ts.isJsxText(n) && !ts.isTemplateMiddle(n) && !ts.isTemplateTail(n))) saida.push({ linha: fonte.getLineAndCharacterOfPosition(n.getStart()).line + 1, texto });
    ts.forEachChild(n, ver);
  };
  ver(fonte);
  return saida;
}

test("os textos do site dizem veículo, e não carro", () => {
  const ficheiros = readdirSync(RAIZ, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test."));
  const mal = ficheiros.flatMap((f) => textosDe(join(RAIZ, f)).filter(({ texto }) => !PERMITIDAS.some((p) => p.test(texto))).map(({ linha, texto }) => `${relative(RAIZ, join(RAIZ, f))}:${linha} ${texto}`));
  expect(ficheiros.length).toBeGreaterThan(100); expect(mal).toEqual([]);
});
