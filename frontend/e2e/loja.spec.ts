import { expect, test } from "@playwright/test";
import { abrirComo, criarConsulta, criarConta, criarVendedor, lerEmail, novoEmail } from "./apoio/contas";
import { escreverMorada, semCodigosPostais, semScrollHorizontal } from "./apoio/pagina";

test("convidar um vendedor, que aceita pelo link do email", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Célia Convida"), email = novoEmail();
  const page = await (await abrirComo(browser, dono, opcoes)).newPage();
  await page.goto("/painel/colaboradores");
  await page.getByRole("button", { name: "Convidar vendedor" }).first().click();
  const janela = page.getByRole("dialog", { name: "Convidar vendedor" });
  await janela.getByRole("button", { name: "Enviar convite" }).click();
  await expect(janela.locator("[aria-invalid=true]")).toHaveCount(1);
  await janela.getByLabel("Email do vendedor").fill(email);
  await janela.getByRole("button", { name: "Enviar convite" }).click();
  await expect(page.getByText(`Convite enviado para ${email}.`)).toBeVisible();
  await semScrollHorizontal(page);

  const { texto } = await lerEmail(email, /convi|loja|stand/i);
  const novo = await (await browser.newContext(opcoes)).newPage();
  await semCodigosPostais(novo);
  await novo.goto(texto.match(/https?:\/\/\S+/)![0]);
  await expect(novo.getByRole("heading", { name: /Junte-se à loja Stand Célia/ })).toBeVisible();
  await novo.getByLabel("O seu nome").fill("Vítor Aceita");
  await novo.getByRole("button", { name: "Continuar" }).click();
  await escreverMorada(novo);
  await novo.getByRole("checkbox").check();
  await novo.getByRole("button", { name: "Aceitar convite" }).click();
  await expect(novo).toHaveURL(/\/painel$/, { timeout: 30_000 });

  await page.reload();
  await expect(page.getByRole("button", { name: "Ações para Vítor Aceita" })).toBeVisible();
});

test("o vendedor não gere a loja, e suspenso deixa de entrar", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Sara Suspende"), vendedor = await criarVendedor(dono, "Sérgio Sai");
  const { id: doDono } = await criarConsulta(dono), { id: dele } = await criarConsulta(vendedor);
  const deles = await (await abrirComo(browser, vendedor, opcoes)).newPage();
  await deles.goto("/painel/colaboradores");
  await expect(deles.getByRole("heading", { name: "Não tem acesso a esta página" })).toBeVisible();
  // Não basta esconder o ecrã: a API também recusa.
  expect((await vendedor.api.get("/api/loja/colaboradores")).ok()).toBe(false);
  expect((await vendedor.api.post("/api/loja/convites", { data: { email: novoEmail() } })).ok()).toBe(false);
  expect((await vendedor.api.get(`/api/conta/consultas/${doDono}`)).status()).toBe(404);
  expect((await dono.api.get(`/api/conta/consultas/${dele}`)).status()).toBe(200);

  const page = await (await abrirComo(browser, dono, opcoes)).newPage();
  await page.goto("/painel/colaboradores");
  await page.getByRole("button", { name: "Ações para Sérgio Sai" }).click();
  await page.getByRole("menuitem", { name: "Suspender acesso" }).click();
  await page.getByRole("dialog", { name: "Suspender Sérgio Sai?" }).getByRole("button", { name: "Suspender acesso" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(async () => (await vendedor.api.get("/api/conta/consultas")).status()).toBe(401);
  await deles.goto("/painel");
  await expect(deles.getByRole("main").getByRole("link", { name: "Iniciar sessão" })).toBeVisible();
});
