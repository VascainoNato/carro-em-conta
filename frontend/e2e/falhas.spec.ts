import { expect, test } from "@playwright/test";
import { comConta } from "./apoio/contas";
import { dizerIntencao, escolherClio } from "./apoio/pagina";

const parada = { status: 502, json: { sucesso: false, erro: { codigo: "API_INDISPONIVEL", mensagem: "Não conseguimos ligar ao servidor." } } };

test("com a API parada, aparece o aviso e dá para tentar de novo sem perder o formulário", async ({ browser, contextOptions, viewport }) => {
  const page = await comConta({ browser, contextOptions, viewport }, "particular");
  await page.goto("/comprar/particular");
  await escolherClio(page);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Preço pedido", { exact: true }).fill("9000"); await dizerIntencao(page);
  await page.route("**/api/**", (r) => r.fulfill(parada));
  await page.getByRole("button", { name: "Ver se é bom preço" }).click();
  const aviso = page.getByRole("dialog", { name: "Ocorreu um erro" });
  await expect(aviso).toBeVisible();
  await page.unroute("**/api/**");
  await aviso.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(aviso).toHaveCount(0);
  await page.getByRole("button", { name: "Ver se é bom preço" }).click();
  await expect(page.getByRole("heading", { name: /^Resultado da (compra|venda)$/ })).toBeVisible();
});

test("sem ligação à internet, também há um aviso", async ({ page }) => {
  await page.goto("/entrar");
  await page.route("**/api/**", (r) => r.abort());
  await page.getByLabel("Email", { exact: true }).fill("alguem@exemplo.pt");
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(page.getByRole("heading", { name: "Ocorreu um erro" }).or(page.getByRole("main").getByRole("alert")).first()).toBeVisible();
});

test("um convite e um link que não existem explicam o que se passou", async ({ page }) => {
  await page.goto(`/convite?token=${"x".repeat(43)}`);
  await expect(page.getByRole("heading", { name: "Não foi possível abrir o convite" })).toBeVisible();
  await page.goto(`/partilha/${"0".repeat(32)}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("€");
});
