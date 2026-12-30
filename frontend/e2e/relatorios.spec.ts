import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { abrirComo, criarConsulta, criarConta, dados } from "./apoio/contas";
import { abrirMenu, confirmarScroll } from "./apoio/pagina";

test("reabrir uma consulta, ver o PDF e descarregá-lo", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Rosa Relatório"), consulta = await criarConsulta(dono);
  const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage();
  await page.goto("/painel/consultas");
  await page.getByRole("link", { name: /Ver o resultado/ }).click();
  await expect(page.getByText("Consulta feita:")).toBeVisible();
  // O que se vê é o que ficou guardado nesse dia.
  await expect(page.getByRole("region", { name: "Resultado" })).toContainText(consulta.valor.toLocaleString("de-DE"));
  await confirmarScroll(page);

  await page.getByRole("button", { name: "Ver PDF" }).click();
  const janela = page.getByRole("dialog", { name: "O relatório" });
  await expect(janela.getByRole("region", { name: /Página 1 de/ })).toBeVisible({ timeout: 30_000 });
  const folhas = janela.getByRole("region", { name: "Páginas do relatório" });
  await folhas.hover();
  await page.mouse.wheel(0, 300);
  await expect.poll(() => folhas.evaluate((f) => f.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(janela).toHaveCount(0);
  await confirmarScroll(page);

  const [ficheiro] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descarregar" }).click()]);
  expect(ficheiro.suggestedFilename()).toMatch(/\.pdf$/);
  expect((await readFile(await ficheiro.path())).subarray(0, 5).toString()).toBe("%PDF-");
});

test("desativar um link no painel, e cancelar a consulta", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Lino Links"), consulta = await criarConsulta(dono);
  const contexto = await abrirComo(browser, dono, { ...contextOptions, viewport }), page = await contexto.newPage();
  await page.goto(`/comprar/profissional?passo=resultado&consulta=${consulta.id}`);
  await page.getByRole("button", { name: "Partilhar" }).click();
  await page.getByText("Link público").click();
  const link = page.getByRole("textbox", { name: "Link do resultado" });
  await expect(link).toHaveValue(/\/partilha\//, { timeout: 20_000 });
  const endereco = await link.inputValue();
  await page.goto("/painel/consultas");
  await page.getByRole("button", { name: /Desativar o link/ }).click();
  await expect(page.getByRole("heading", { name: "Links partilhados" })).toHaveCount(0);
  const visitante = await contexto.newPage();
  await visitante.goto(endereco);
  await expect(visitante.getByRole("heading", { name: "O preço deste veículo" })).toHaveCount(0);

  await page.getByRole("button", { name: /^Ações para/ }).click();
  await page.getByRole("menuitem", { name: "Cancelar consulta" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar consulta" }).click();
  await expect.poll(async () => (await dados<unknown[]>(dono.api.get("/api/conta/consultas"))).length).toBe(0);
});

test("cada pessoa só abre as suas consultas", async ({ browser, contextOptions, viewport }) => {
  const [dono, outro] = await Promise.all([criarConta("lojista", "Dono Próprio"), criarConta("particular", "Outro Alguém")]);
  const { id } = await criarConsulta(dono);
  expect((await outro.api.get(`/api/conta/consultas/${id}`)).status()).toBe(404);
  const page = await (await abrirComo(browser, outro, { ...contextOptions, viewport })).newPage();
  await page.goto(`/comprar/profissional?passo=resultado&consulta=${id}`);
  await expect(page.getByRole("main")).not.toContainText("As contas");
  await page.goto("/painel");
  await abrirMenu(page);
  await expect(page.getByRole("link", { name: "Colaboradores" })).toHaveCount(0);
});
