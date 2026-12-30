import { expect, type Page } from "@playwright/test";

/** A página desliza quando a pessoa roda o rato. Com window.scrollTo não servia: funciona mesmo com a página trancada. */
export async function confirmarScroll(page: Page) {
  const { width, height } = page.viewportSize()!;
  await expect(async () => {
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight), "a página devia ser mais alta do que o ecrã").toBeGreaterThan(20);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.mouse.move(width * 0.6, height * 0.6);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.scrollY), "a página devia deslizar").toBeGreaterThan(15);
  }).toPass({ timeout: 8_000 });
}

export async function semScrollHorizontal(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

/** O serviço de códigos postais é de fora: os testes não o usam. Responde como se não conhecesse o código, e a morada escreve-se à mão. */
export const semCodigosPostais = (page: Page) => page.route("**/api/codigos-postais?*", (r) => r.fulfill({ status: 404, json: { sucesso: false, erro: { codigo: "NAO_ENCONTRADO", mensagem: "Não encontrámos este código postal." } } }));

export const escreverMorada = async (page: Page, rua = "Rua das Flores, 10") => {
  await page.getByLabel("Código postal", { exact: true }).fill("4050262");
  await page.getByLabel("Localidade").fill("Porto");
  await page.getByLabel("Rua e número").fill(rua);
  await page.getByLabel("Concelho").fill("Porto (Porto)");
  await page.keyboard.press("Escape");
};

/** O mesmo carro em todas as consultas: há vários à venda no banco de QA. */
export async function escolherClio(page: Page) {
  await page.getByLabel("Marca", { exact: true }).selectOption("Renault");
  await page.getByLabel("Modelo", { exact: true }).selectOption("Clio");
  await page.getByLabel("Ano", { exact: true }).fill("2018");
  await page.getByLabel("Quilómetros (opcional)", { exact: true }).fill("90000");
}

/** No telemóvel, as ligações do site estão dentro do menu. */
export async function abrirMenu(page: Page) {
  const menu = page.getByRole("button", { name: "Abrir menu" });
  if (await menu.isVisible()) await menu.click();
}

/** O particular diz sempre o que pretende. */
export async function dizerIntencao(page: Page, prazo?: string) {
  await page.getByLabel("O que pretende?").selectOption(prazo ? "negocio" : "valor");
  if (prazo) await page.getByLabel("Quando?").selectOption({ label: prazo });
}
