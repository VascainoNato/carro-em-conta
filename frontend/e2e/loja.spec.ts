import { expect, test } from "@playwright/test";
import { abrirComo, criarConsulta, criarConta, criarGerente, criarVendedor, lerEmail, novoEmail } from "./apoio/contas";
import { escreverMorada, semCodigosPostais, semScrollHorizontal } from "./apoio/pagina";

test("convidar um vendedor, que aceita pelo link do email", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Célia Convida"), email = novoEmail();
  const page = await (await abrirComo(browser, dono, opcoes)).newPage();
  await page.goto("/painel/colaboradores");
  await page.getByRole("button", { name: "Convidar pessoa" }).first().click();
  const janela = page.getByRole("dialog", { name: "Convidar pessoa" });
  await janela.getByRole("button", { name: "Enviar convite" }).click();
  await expect(janela.locator("[aria-invalid=true]")).toHaveCount(1);
  await janela.getByLabel("Email da pessoa").fill(email);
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

test("o responsável nomeia um gerente, que recebe o aviso e passa a gerir a loja", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Dora Nomeia"), gil = await criarVendedor(dono, "Gil Nomeado"), rita = await criarVendedor(dono, "Rita Vende");
  const { id } = await criarConsulta(rita);
  expect((await gil.api.get(`/api/conta/consultas/${id}`)).status()).toBe(404);
  const dele = await (await abrirComo(browser, gil, opcoes)).newPage();
  await dele.goto("/painel");
  await expect(dele.getByRole("button", { name: "Notificações" })).toBeVisible();

  const page = await (await abrirComo(browser, dono, opcoes)).newPage();
  await page.goto("/painel/colaboradores");
  await page.getByRole("button", { name: "Ações para Gil Nomeado" }).click();
  await page.getByRole("menuitem", { name: "Nomear gerente" }).click();
  await page.getByRole("dialog", { name: "Nomear Gil Nomeado gerente?" }).getByRole("button", { name: "Nomear gerente" }).click();
  await expect(page.getByText(/Função alterada para gerente/)).toBeVisible();
  // O dono já tinha os dois convites aceites.
  await page.getByRole("button", { name: "Notificações: 2 por ler" }).click();
  await expect(page.getByText("Rita Vende entrou na loja como vendedor.")).toBeVisible();
  await semScrollHorizontal(page);

  // Chega pela ligação, sem atualizar a página.
  await dele.getByRole("button", { name: "Notificações: 1 por ler" }).click({ timeout: 15_000 });
  await dele.getByRole("link", { name: /Agora é gerente/ }).click();
  await expect(dele.getByRole("heading", { name: "Colaboradores", exact: true })).toBeVisible();
  await expect(dele.getByRole("button", { name: "Convidar vendedor" })).toBeVisible();
  expect((await gil.api.get(`/api/conta/consultas/${id}`)).status()).toBe(200);
  await lerEmail(gil.email, /Agora é gerente/);
});

test("o gerente não mexe noutro gerente nem no dono, mesmo pela API", async () => {
  const dono = await criarConta("lojista", "Olga Dona"), gil = await criarGerente(dono, "Gil Um"), eva = await criarGerente(dono, "Eva Dois"), rita = await criarVendedor(gil, "Rita Dele");
  for (const p of [dono, eva]) expect((await gil.api.put(`/api/loja/colaboradores/${p.id}/acesso`, { data: { ativo: false } })).status()).toBe(404);
  expect((await gil.api.put(`/api/loja/colaboradores/${rita.id}/funcao`, { data: { funcao: "gerente" } })).status()).toBe(403);
  expect((await gil.api.post("/api/loja/convites", { data: { email: novoEmail(), funcao: "gerente" } })).status()).toBe(403);
  expect((await gil.api.put(`/api/loja/colaboradores/${rita.id}/acesso`, { data: { ativo: false } })).status()).toBe(200);
});

test("o cabeçalho com o sino cabe em todas as larguras, mesmo com um nome comprido", async ({ browser, contextOptions }) => {
  const dono = await criarConta("lojista", "Maximiliana Vasconcelos Albuquerque"), page = await (await abrirComo(browser, dono, contextOptions)).newPage();
  await page.goto("/painel");
  await expect(page.getByRole("button", { name: "Notificações" })).toBeVisible();
  for (const width of [320, 360, 640, 768, 1023, 1024, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await semScrollHorizontal(page);
  }
});
