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
  const janela = page.getByRole("dialog", { name: "Fechar a garagem por hoje?" });
  await janela.getByRole("button", { name: "Cancelar" }).click();
  await expect(janela).toHaveCount(0);
  await expect(page).toHaveURL(/\/painel$/);
  await abrirMenu(page);
  await page.getByRole("button", { name: "Terminar sessão", exact: true }).click();
  await janela.getByRole("button", { name: "Terminar sessão" }).click();
  await expect(page).toHaveURL("/", { timeout: 15_000 });
  await page.goto("/painel");
  await expect(principal(page).getByRole("link", { name: "Iniciar sessão" })).toBeVisible();
});

test("a janela de terminar sessão tem os botões à direita, e o contorno não fica na opção do menu", async ({ browser, contextOptions, viewport }) => {
  const ana = await criarConta("particular", "Ana Contorno"), page = await (await abrirComo(browser, ana, { ...contextOptions, viewport })).newPage();
  await page.goto("/painel");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await abrirMenu(page);
  const opcao = page.getByRole("button", { name: "Terminar sessão", exact: true }), janela = page.getByRole("dialog", { name: "Fechar a garagem por hoje?" });
  const largo = viewport!.width >= 1024, contorno = () => opcao.evaluate((e) => ({ foco: e === document.activeElement, anel: /0px 0px 0px 3px/.test(getComputedStyle(e).boxShadow) }));
  if (largo) {
    await page.getByRole("link", { name: "Editar conta", exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect.poll(contorno).toEqual({ foco: true, anel: true });
    await page.keyboard.press("Enter");
  } else await opcao.click();
  const [cancelar, terminar, quadro] = await Promise.all([janela.getByRole("button", { name: "Cancelar" }), janela.getByRole("button", { name: "Terminar sessão" }), janela].map(async (x) => (await x.boundingBox())!));
  // Em fila, o que avança fica no fim, à direita. No telemóvel ocupam a mesma largura, com o que avança em cima.
  if (largo) { expect(terminar.x).toBeGreaterThan(cancelar.x + cancelar.width); expect(quadro.x + quadro.width - terminar.x - terminar.width).toBeLessThan(40); }
  else { expect(terminar.y).toBeLessThan(cancelar.y); expect(terminar.width).toBeCloseTo(cancelar.width, 0); }
  await page.keyboard.press("Escape");
  await expect(janela).toHaveCount(0);
  if (largo) await expect.poll(contorno).toEqual({ foco: true, anel: false });
});

test("abrir a página inicial termina a sessão, mas retroceder até ela leva ao painel", async ({ browser, contextOptions, viewport }) => {
  const ana = await criarConta("particular", "Ana Inicio"), contexto = await browser.newContext({ ...contextOptions, viewport }), page = await contexto.newPage();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "TabelAuto", exact: true })).toHaveAttribute("href", "/");
  await contexto.addCookies((await ana.api.storageState()).cookies);
  await page.goto("/painel");
  await expect(page.getByRole("heading", { level: 1, name: /Ana/ })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/painel$/); await expect(page.getByRole("heading", { level: 1, name: /Ana/ })).toBeVisible();

  // Um link do site para o início também fica no painel.
  await page.goto("/esta-pagina-nao-existe");
  await expect(page.getByRole("link", { name: "Voltar ao painel" })).toHaveAttribute("href", "/painel");

  const terminou = page.waitForResponse((r) => r.request().method() === "DELETE" && r.url().endsWith("/sessoes/atual"));
  await page.goto("/");
  await terminou;
  await expect(page).toHaveURL("/"); await expect(page.getByRole("button", { name: /A sua conta/ })).toHaveCount(0);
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

test("os separadores da conta não perdem o que está escrito, e o link das preferências abre no certo", async ({ browser, contextOptions, viewport }) => {
  const p = await criarConta("particular", "Sara Separa"), page = await (await abrirComo(browser, p, { ...contextOptions, viewport })).newPage(), nome = page.getByLabel("O seu nome");
  await page.goto("/painel/conta#preferencias");
  await expect(page.getByText("Partilhar com stands da zona")).toBeVisible(); await expect(nome).toBeHidden();
  await page.getByText("Dados da conta", { exact: true }).click(); await nome.fill("Sara Nova");
  await page.getByText("Preferências", { exact: true }).click(); await expect(nome).toBeHidden();
  await page.getByText("Dados da conta", { exact: true }).click(); await expect(nome).toHaveValue("Sara Nova"); await semScrollHorizontal(page);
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
