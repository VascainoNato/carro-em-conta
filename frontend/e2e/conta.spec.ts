import { expect, test, type Page } from "@playwright/test";
import { abrirComo, criarConta, criarVendedor, lerCodigo, novoEmail, novoNif } from "./apoio/contas";
import { abrirMenu, escreverMorada, semCodigosPostais, semScrollHorizontal } from "./apoio/pagina";

const principal = (page: Page) => page.getByRole("main");
const erros = (page: Page) => principal(page).locator("[aria-invalid=true]");

for (const [perfil, caminho] of [["particular", "/criar-conta/particular"], ["lojista", "/criar-conta/profissional"]] as const) {
  test(`criar conta de ${perfil}, com o código que chega por email`, async ({ page }) => {
    await semCodigosPostais(page);
    const email = novoEmail(), lojista = perfil === "lojista";
    await page.goto(caminho);
    // Vazio, não avança e diz o que falta.
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(erros(page)).toHaveCount(lojista ? 4 : 2);
    if (lojista) {
      await page.getByLabel("Nome do stand").fill("Stand Registo");
      await page.getByLabel("NIF do stand").fill(novoNif());
    }
    await page.getByLabel("O seu nome").fill("Rita Registo");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Continuar" }).click();
    await escreverMorada(page);
    await page.getByRole("button", { name: "Enviar código" }).click();
    await expect(page.getByText("Tem de aceitar os termos para criar conta.")).toBeVisible();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Enviar código" }).click();
    // Com os seis algarismos escritos, confirma sozinho.
    await page.getByLabel("Código de confirmação de 6 dígitos").fill(await lerCodigo(email));
    await expect(page).toHaveURL(/\/painel$/, { timeout: 30_000 });
    await expect(page.getByRole("heading", { level: 1, name: lojista ? /Stand/ : /Rita/ })).toBeVisible();
    await semScrollHorizontal(page);
  });
}

test("entrar com o código, recusar um código errado e sair", async ({ page }) => {
  // Quem cria conta acabou de pedir um código, e só há um por minuto. Um vendedor entra por convite, por isso ainda não pediu nenhum.
  const dono = await criarConta("lojista", "Elsa Dona"), { email } = await criarVendedor(dono, "Elsa Entra");
  await page.goto("/entrar");
  await page.getByLabel("Email", { exact: true }).fill("isto-nao-e-email");
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(erros(page)).toHaveCount(1);
  await page.getByLabel("Email", { exact: true }).fill(dono.email);
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(page.getByText(/Já pediu um código/)).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Enviar código" }).click();
  const campo = page.getByLabel("Código de confirmação de 6 dígitos");
  await expect(campo).toBeVisible();
  const codigo = await lerCodigo(email);
  await campo.fill(codigo === "000000" ? "111111" : "000000");
  await expect(erros(page)).toHaveCount(1);
  await campo.fill(codigo);
  await expect(page).toHaveURL(/\/painel$/, { timeout: 30_000 });

  await abrirMenu(page);
  await page.getByRole("button", { name: "Terminar sessão", exact: true }).click();
  await expect(page).toHaveURL("/", { timeout: 15_000 });
  await page.goto("/painel");
  await expect(principal(page).getByRole("link", { name: "Iniciar sessão" })).toBeVisible();
});

test("editar a conta: valida, guarda e continua guardado", async ({ browser, contextOptions, viewport }) => {
  const p = await criarConta("particular", "Edite Conta");
  const page = await (await abrirComo(browser, p, { ...contextOptions, viewport })).newPage();
  await semCodigosPostais(page);
  await page.goto("/painel/conta");
  await page.getByLabel("O seu nome").fill("");
  await page.getByRole("button", { name: "Guardar alterações" }).click();
  await expect(page.getByText("Indique o seu nome.")).toBeVisible();
  await page.getByLabel("O seu nome").fill("Edite Mudada");
  await page.getByLabel("Rua e número").fill("Rua Nova, 22");
  await page.getByRole("button", { name: "Guardar alterações" }).click();
  await expect.poll(async () => (await (await p.api.get("/api/conta")).json()).dados.nome).toBe("Edite Mudada");
  await page.goto("/painel/conta");
  await expect(page.getByLabel("Rua e número")).toHaveValue("Rua Nova, 22");
});

test("pedir a recuperação da conta de quem perdeu o email", async ({ page }) => {
  await page.goto("/recuperar/conta");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(erros(page)).toHaveCount(3);
  await page.getByLabel("Email da conta").fill(novoEmail());
  await page.getByLabel("O seu nome").fill("Raul Recupera");
  await page.getByLabel(/Código postal/).fill("4050262");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "O que aconteceu?" })).toBeVisible();
  const [motivo, criada] = await principal(page).getByRole("combobox").all();
  await motivo.selectOption("sem-acesso");
  await criada.selectOption("nao-sei");
  await page.getByLabel("Email que usa agora").fill(novoEmail());
  await page.getByRole("textbox", { name: "O que aconteceu?" }).fill("Perdi o acesso ao email quando mudei de operadora.");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Enviar pedido" }).click();
  await expect(page.getByRole("heading", { name: "Pedido enviado" })).toBeVisible();
});
