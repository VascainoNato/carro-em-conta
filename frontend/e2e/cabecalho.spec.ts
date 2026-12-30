import { expect, test } from "@playwright/test";
import { abrirComo, criarConta } from "./apoio/contas";

// O Playwright esconde a barra de deslocação, e é ela que empurra a página quando aparece e desaparece.
// O macOS só a mostra fixa com um rato ligado. Aqui é sempre fixa, para o resultado não depender do computador.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"], args: ["--disable-features=OverlayScrollbar"] } });

const ROTAS = ["/painel", "/painel/consultas", "/painel/consultas?aba=pedidos", "/painel/quadro", "/painel/chat", "/painel/garagem", "/painel/mercado", "/painel/conta", "/comprar", "/comparar", "/avancado", "/termos"];

for (const tipo of ["particular", "lojista"] as const) test(`com sessão, o cabeçalho fica no mesmo sítio em todas as páginas: ${tipo}`, async ({ browser, contextOptions, viewport }, info) => {
  const conta = await criarConta(tipo, "Rita Topo"), contexto = await abrirComo(browser, conta, { ...contextOptions, viewport });
  const page = await contexto.newPage(), cabecalho = page.locator("#cabecalho"), medidas: Record<string, string> = {};
  for (const rota of ROTAS) {
    await page.goto(rota); await expect(cabecalho.getByRole("search")).toBeVisible(); await expect(page.locator("main h1").first()).toBeAttached(); await page.waitForTimeout(300);
    medidas[rota] = await cabecalho.evaluate((c) => [c, ...c.querySelectorAll("a[aria-label=TabelAuto], [role=search], button")].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(","); }).join(" | "));
    if (process.env.FOTOS && ["/painel", "/painel/chat", "/painel/conta", "/termos"].includes(rota)) await page.screenshot({ path: `${process.env.FOTOS}/c-${tipo}${rota.replaceAll("/", "-")}-${info.project.name}.png` });
  }
  // Sem uma barra a ocupar espaço, este teste não provava nada.
  expect(await page.evaluate(() => innerWidth - document.documentElement.clientWidth)).toBeGreaterThan(0);
  expect(medidas).toEqual(Object.fromEntries(ROTAS.map((r) => [r, medidas["/painel"]])));
});
