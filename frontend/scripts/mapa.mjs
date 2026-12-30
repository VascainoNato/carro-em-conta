/**
 * Faz src/lib/mapa.dados.json, o desenho dos concelhos, e public/mapa/*.json, os mesmos limites em longitude e latitude, para o mapa em 3D.
 * Corre-se à mão, só quando os limites mudam:
 *   node scripts/mapa.mjs <pasta>
 *
 * A pasta tem os concelhos em GeoJSON, com longitude e latitude:
 *   continente/*.json  https://ogcapi.dgterritorio.gov.pt/collections/municipios/items?f=json (em páginas)
 *   ilhas/*.geojson    os mesmos limites para as regiões autónomas (código em "Codigo" ou "DICO")
 *
 * Fonte: Direção-Geral do Território (DGT), Carta Administrativa Oficial de Portugal. Licença CC BY 4.0.
 * Alterações: contornos simplificados e ilhas pequenas retiradas. No desenho, a Madeira e os Açores estão fora da posição e da escala; no mapa em 3D, não.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const pasta = process.argv[2];
if (!pasta) throw new Error("Diga a pasta com os ficheiros.");
const ler = (f) => JSON.parse(readFileSync(f, "utf8")), aqui = import.meta.dirname;
const NOMES = new Map(readFileSync(path.join(aqui, "../../backend/db/concelhos.csv"), "utf8").trim().split(/\r?\n/).map((l) => l.split(";")).map((l) => [l[0], l[1]]));
const DISTRITOS = ["Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra", "Évora", "Faro", "Guarda", "Leiria", "Lisboa", "Portalegre", "Porto", "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu"];
const zonaDe = (codigo) => { const d = Number(codigo.slice(0, 2)); return d <= 18 ? DISTRITOS[d - 1] : d < 40 ? "Madeira" : "Açores"; };

/** Cada parte do país: a latitude de referência, a escala e o canto onde fica. Uma unidade são 100 metros no Continente. Os três grupos dos Açores ficam mais juntos do que na realidade. */
const PARTES = {
  continente: { lat: 39.6, escala: 1, canto: [1270, 60] }, madeira: { lat: 32.75, escala: 1, canto: [90, 4560] },
  ocidental: { lat: 38.5, escala: 0.7, canto: [90, 2560] }, central: { lat: 38.5, escala: 0.7, canto: [90, 2900] }, oriental: { lat: 38.5, escala: 0.7, canto: [590, 3520] },
};
const parteDe = (codigo) => { const d = Number(codigo.slice(0, 2)); return d <= 18 ? "continente" : d < 40 ? "madeira" : d >= 48 ? "ocidental" : d >= 43 ? "central" : "oriental"; };
/** Os Selvagens ficam a 280 km da Madeira: encolhiam a caixa toda. */
const LONGE = 32;

const linhas = [
  ...readdirSync(path.join(pasta, "continente")).filter((f) => f.endsWith(".json")).flatMap((f) => ler(path.join(pasta, "continente", f)).features).map((f) => ({ codigo: f.properties.dtmn, g: f.geometry })),
  ...readdirSync(path.join(pasta, "ilhas")).filter((f) => f.endsWith("json")).flatMap((f) => ler(path.join(pasta, "ilhas", f)).features).map((f) => ({ codigo: f.properties.DICO ?? f.properties.Codigo, g: f.geometry })).filter((l) => l.codigo > "30"),
].map(({ codigo, g }) => {
  const { lat, escala } = PARTES[parteDe(codigo)], x = 1113.2 * Math.cos((lat * Math.PI) / 180) * escala, y = 1113.2 * escala;
  const poligonos = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).filter(([fora]) => fora[0][1] > LONGE || fora[0][0] > -15);
  return { codigo, parte: parteDe(codigo), originais: structuredClone(poligonos), poligonos: poligonos.map((p) => p.map((anel) => anel.map(([lon, la]) => [lon * x, -la * y]))) };
});
if (linhas.length !== 308 || new Set(linhas.map((l) => l.codigo)).size !== 308) throw new Error(`Esperava 308 concelhos e vieram ${linhas.length}.`);
for (const [nome, { canto }] of Object.entries(PARTES)) {
  const dela = linhas.filter((l) => l.parte === nome), pontos = dela.flatMap((l) => l.poligonos.flatMap((p) => p[0]));
  const x0 = pontos.reduce((m, p) => Math.min(m, p[0]), Infinity), y0 = pontos.reduce((m, p) => Math.min(m, p[1]), Infinity);
  for (const l of dela) for (const p of l.poligonos) for (const anel of p) for (const ponto of anel) { ponto[0] += canto[0] - x0; ponto[1] += canto[1] - y0; }
}

const temp = mkdtempSync(path.join(tmpdir(), "mapa-")), em = (f) => path.join(temp, f);
writeFileSync(em("todos.json"), JSON.stringify({ type: "FeatureCollection", features: linhas.map((l) => ({ type: "Feature", properties: { codigo: l.codigo, zona: zonaDe(l.codigo) }, geometry: { type: "MultiPolygon", coordinates: l.poligonos } })) }));
// As fronteiras comuns são simplificadas uma vez só: não ficam falhas entre vizinhos.
execFileSync("npx", ["-y", "mapshaper@0.6.121", em("todos.json"), "snap", "-simplify", "interval=2.5", "keep-shapes", "planar", "-filter-islands", "min-area=200", "-clean", "-o", em("concelhos.json"), "format=geojson", "precision=1", "-dissolve", "zona", "-o", em("zonas.json"), "format=geojson", "precision=1"], { stdio: "inherit" });

const poligonosDe = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
/** Em passos inteiros a partir do ponto anterior: ocupa menos de metade. */
const caminho = (g) => poligonosDe(g).flat().map((anel) => { let [x, y] = anel[0]; return `M${x} ${y}l${anel.slice(1, -1).map(([a, b]) => { const d = `${a - x} ${b - y}`; [x, y] = [a, b]; return d; }).join(" ")}z`; }).join("").replaceAll(" -", "-");
const caixa = (g) => { const p = poligonosDe(g).flatMap((q) => q[0]), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x = Math.min(...xs), y = Math.min(...ys); return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]; };
const area = (anel) => Math.abs(anel.reduce((s, [x, y], i) => { const [a, b] = anel[(i + 1) % anel.length]; return s + x * b - a * y; }, 0) / 2);
const distancia = ([px, py], aneis) => {
  let dentro = false, menor = Infinity;
  for (const anel of aneis) for (let i = 1; i < anel.length; i++) {
    const [ax, ay] = anel[i - 1], [bx, by] = anel[i];
    if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) dentro = !dentro;
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    menor = Math.min(menor, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return dentro ? menor : -menor;
};
/** O ponto mais longe das fronteiras, na parte maior, e a folga que tem à volta. */
const centro = (g) => {
  const maior = poligonosDe(g).toSorted((a, b) => area(b[0]) - area(a[0]))[0], [x, y, l, a] = caixa({ type: "Polygon", coordinates: maior });
  let melhor = { p: [x + l / 2, y + a / 2], d: -Infinity };
  for (let passo = Math.max(l, a) / 24, volta = 0; volta < 3; volta++, passo /= 6) { const [cx, cy] = melhor.p, n = volta ? 6 : 13; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const p = [cx + i * passo, cy + j * passo], d = distancia(p, maior); if (d > melhor.d) melhor = { p, d }; } }
  return [...melhor.p.map(Math.round), Math.floor(melhor.d)];
};
const forma = (g) => ({ d: caminho(g), caixa: caixa(g), centro: centro(g) });
const concelhos = Object.fromEntries(ler(em("concelhos.json")).features.map((f) => [f.properties.codigo, { nome: NOMES.get(f.properties.codigo), zona: f.properties.zona, ...forma(f.geometry) }]).toSorted(([a], [b]) => a.localeCompare(b)));
const zonas = Object.fromEntries(ler(em("zonas.json")).features.map((f) => [f.properties.zona, forma(f.geometry)]).toSorted(([a], [b]) => a.localeCompare(b, "pt")));
// Os do mapa em 3D ficam no sítio certo e com mais pormenor: o interval é em metros.
writeFileSync(em("reais.json"), JSON.stringify({ type: "FeatureCollection", features: linhas.map((l) => ({ type: "Feature", properties: { codigo: l.codigo, zona: zonaDe(l.codigo) }, geometry: { type: "MultiPolygon", coordinates: l.originais } })) }));
const publica = path.join(aqui, "../public/mapa");
mkdirSync(publica, { recursive: true });
execFileSync("npx", ["-y", "mapshaper@0.6.121", em("reais.json"), "snap", "-simplify", "interval=140", "keep-shapes", "-filter-islands", "min-area=1km2", "-clean", "-o", path.join(publica, "concelhos.json"), "format=geojson", "precision=0.0001", "-dissolve", "zona", "-o", path.join(publica, "distritos.json"), "format=geojson", "precision=0.0001"], { stdio: "inherit" });
if (ler(path.join(publica, "concelhos.json")).features.length !== 308 || ler(path.join(publica, "distritos.json")).features.length !== 20) throw new Error("Falta algum concelho no mapa em 3D.");
/** Em graus: [centro, com a longitude e a latitude; a folga à volta dele, em quilómetros; e os cantos sudoeste e nordeste]. */
const lugar = (g) => {
  const k = Math.cos((poligonosDe(g)[0][0][0][1] * Math.PI) / 180), emMetros = { type: "MultiPolygon", coordinates: poligonosDe(g).map((p) => p.map((anel) => anel.map(([x, y]) => [x * k * 11132, y * 11132]))) };
  const [x, y, folga] = centro(emMetros), [o, s, l, a] = caixa(g), r = (n) => Math.round(n * 1e4) / 1e4;
  return [r(x / k / 11132), r(y / 11132), Math.round(folga) / 100, r(o), r(s), r(o + l), r(s + a)];
};
const lugares = (ficheiro, chave) => Object.fromEntries(ler(path.join(publica, ficheiro)).features.map((f) => [f.properties[chave], lugar(f.geometry)]).toSorted(([a], [b]) => a.localeCompare(b, "pt")));
writeFileSync(path.join(aqui, "../src/lib/mapa.lugares.json"), `${JSON.stringify({ concelhos: lugares("concelhos.json", "codigo"), zonas: lugares("distritos.json", "zona") })}\n`);
// O nome do concelho vai no ficheiro, para o mapa o escrever.
const comNomes = ler(path.join(publica, "concelhos.json"));
for (const f of comNomes.features) f.properties.nome = NOMES.get(f.properties.codigo);
writeFileSync(path.join(publica, "concelhos.json"), JSON.stringify(comNomes));
rmSync(temp, { recursive: true });
if (Object.keys(concelhos).length !== 308 || Object.keys(zonas).length !== 20 || Object.values(concelhos).some((c) => !c.nome || !c.d)) throw new Error("Falta algum concelho.");
const destino = path.join(aqui, "../src/lib/mapa.dados.json");
writeFileSync(destino, `${JSON.stringify({ concelhos, zonas })}\n`);
console.log(destino, readFileSync(destino).length, "bytes", Object.entries(zonas).map(([n, z]) => `${n} ${z.caixa} r${z.centro[2]}`).join(" | "));
