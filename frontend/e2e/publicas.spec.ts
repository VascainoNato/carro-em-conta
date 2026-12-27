import { expect, test } from "@playwright/test";
import { confirmarScroll, semScrollHorizontal } from "./apoio/pagina";

const PAGINAS = [
  "/", "/termos", "/privacidade", "/estado", "/comprar", "/comprar/particular", "/comprar/profissional", "/vender", "/vender/particular", "/vender/profissional",
  "/comparar", "/avancado", "/entrar", "/criar-conta", "/criar-conta/particular", "/criar-conta/profissional", "/recuperar", "/recuperar/conta",
];

test("todas as páginas públicas abrem, com um título e sem scroll horizontal", async ({ page }) => {
  const falhas: string[] = [];
  page.on("pageerror", (e) => falhas.push(`${page.url()}: ${e.message}`));
  for (const caminho of PAGINAS) {
    const r = await page.goto(caminho);
    expect(r!.status(), caminho).toBe(200);
    await expect(page.getByRole("heading", { level: 1 }).first(), caminho).toBeVisible();
    await expect(page, caminho).toHaveTitle(/TabelAuto/);
    await semScrollHorizontal(page);
  }
  expect(falhas).toEqual([]);
});

test("a página inicial e os termos deslizam", async ({ page }) => {
  for (const caminho of ["/", "/termos", "/privacidade"]) { await page.goto(caminho); await confirmarScroll(page); }
});

test("um endereço que não existe mostra a página de avaria", async ({ page }) => {
  expect((await page.goto("/nao-existe"))!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  await page.getByRole("link", { name: "Ir para o início" }).click();
  await expect(page).toHaveURL("/");
});

test("sem sessão, as páginas da conta pedem para entrar", async ({ page }) => {
  for (const caminho of ["/painel", "/painel/consultas", "/painel/conta", "/painel/colaboradores", "/painel/chat"]) {
    await page.goto(caminho);
    await expect(page.getByRole("main").getByRole("link", { name: "Iniciar sessão" }), caminho).toBeVisible();
  }
});
