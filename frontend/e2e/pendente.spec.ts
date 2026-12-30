import { expect, test } from "@playwright/test";
import { criarConta, criarVendedor, lerCodigo, novoEmail } from "./apoio/contas";
import { dizerIntencao, escolherClio, escreverMorada, semCodigosPostais, semScrollHorizontal } from "./apoio/pagina";

test("sem sessão, a consulta fica guardada e o resultado abre depois de criar conta", async ({ page }) => {
  await semCodigosPostais(page);
  const email = novoEmail(), calculos: string[] = [];
  page.on("request", (r) => { if (/api\/(avaliacoes|simulacoes)$/.test(r.url())) calculos.push(r.url()); });
  await page.goto("/vender/particular"); await escolherClio(page);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("O que pretende?").selectOption("negocio"); await page.getByRole("button", { name: "Ver quanto vale" }).click();
  await expect(page.getByText("Escolha quando.")).toBeVisible();
  await dizerIntencao(page, "Até 3 meses"); await semScrollHorizontal(page);
  await page.getByRole("button", { name: "Ver quanto vale" }).click();
  const janela = page.getByRole("dialog", { name: "A sua consulta está guardada" });
  await expect(janela).toBeVisible(); await expect(page.getByRole("region", { name: "Resultado" })).toHaveCount(0); expect(calculos).toEqual([]);
  // Fechar não perde o que se escreveu.
  await page.keyboard.press("Escape"); await expect(janela).toHaveCount(0); await expect(page.getByLabel("Quando?")).toHaveValue("3-meses");
  await page.getByRole("button", { name: "Ver quanto vale" }).click(); await janela.getByRole("link", { name: "Criar conta" }).click();

  await expect(page).toHaveURL(/criar-conta\/particular/); await expect(page.getByText("A sua consulta está guardada.")).toBeVisible();
  await page.getByLabel("O seu nome").fill("Pia Pendente"); await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Continuar" }).click(); await escreverMorada(page);
  await page.getByRole("checkbox").check(); await page.getByRole("button", { name: "Enviar código" }).click();
  await page.getByLabel("Código de confirmação de 6 dígitos").fill(await lerCodigo(email));
  await expect(page).toHaveURL(/\/vender\/particular\?passo=resultado&consulta=/, { timeout: 30_000 });
  await expect(page.getByRole("region", { name: "Resultado" })).toContainText("€");

  // A intenção vê-se e muda-se aqui, sem fazer outra consulta.
  const intencao = page.getByRole("region", { name: "A sua intenção" });
  await expect(intencao.getByLabel("Quando?")).toHaveValue("3-meses");
  await intencao.getByLabel("O que pretende?").selectOption("valor"); await expect(intencao.getByText("Guardado.")).toBeVisible(); await expect(intencao.getByLabel("Quando?")).toHaveCount(0);
  await semScrollHorizontal(page);
  await page.reload(); await expect(intencao.getByLabel("O que pretende?")).toHaveValue("valor");
  await page.goto("/painel/consultas"); await expect(page.getByRole("link", { name: /Ver o resultado/ })).toHaveCount(1);
});

test("quem já tem conta inicia sessão, abre a calculadora no mesmo veículo e as contas ficam na mesma consulta", async ({ page }) => {
  const dono = await criarConta("lojista", "Gil Guardada"), vendedor = await criarVendedor(dono, "Vera Volta");
  await page.goto("/avancado"); await escolherClio(page); await page.getByRole("button", { name: "Calcular" }).click();
  await page.getByRole("dialog", { name: "A sua consulta está guardada" }).getByRole("link", { name: "Iniciar sessão" }).click();
  await page.getByLabel("Email", { exact: true }).fill(vendedor.email); await page.getByRole("button", { name: "Enviar código" }).click();
  await page.getByLabel("Código de confirmação de 6 dígitos").fill(await lerCodigo(vendedor.email));
  await expect(page).toHaveURL(/\/avancado\?passo=contas&consulta=/, { timeout: 30_000 });
  await page.getByText("Profissional", { exact: true }).click(); await page.getByRole("textbox", { name: /ganhar/ }).fill("10");
  await expect(page.getByText(/: 10% do custo/)).toBeVisible();
  await expect.poll(async () => { const { dados } = await (await vendedor.api.get("/api/conta/consultas")).json(); return [dados.length, dados[0]?.contas?.objetivo]; }).toEqual([1, 10]);
});

test("comparar sem sessão também pede conta, sem mostrar preços", async ({ page }) => {
  await page.goto("/comparar");
  for (const [grupo, marca, modelo] of [["1.º modelo", "Renault", "Clio"], ["2.º modelo", "Peugeot", "208"]]) {
    const g = page.getByRole("group", { name: grupo }); await g.getByLabel("Marca").selectOption(marca); await g.getByLabel("Modelo", { exact: true }).selectOption(modelo);
  }
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "A sua consulta está guardada" })).toBeVisible(); await expect(page.locator("main")).not.toContainText("€");
  await semScrollHorizontal(page);
});
