import { expect, test } from "@playwright/test";
import { abrirComo, comConta, criarConta, dados, lerEmail } from "./apoio/contas";
import { dizerIntencao, escolherClio, semScrollHorizontal } from "./apoio/pagina";

test("comprar como particular: diz se o preço é bom", async ({ browser, contextOptions, viewport }) => {
  const page = await comConta({ browser, contextOptions, viewport }, "particular");
  await page.goto("/comprar/particular");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Escolha a marca.")).toBeVisible();
  await escolherClio(page);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Ver se é bom preço" }).click();
  await expect(page.getByText("Indique o preço pedido.")).toBeVisible(); await expect(page.getByText("Escolha o que pretende.")).toBeVisible();
  await page.getByLabel("Preço pedido", { exact: true }).fill("15000"); await dizerIntencao(page);
  await page.getByRole("button", { name: "Ver se é bom preço" }).click();
  await expect(page.getByRole("heading", { name: /^Resultado da (compra|venda)$/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Resultado" })).toContainText(/Caro|Acima/);
  await expect(page.getByRole("heading", { name: "Preços no mercado" })).toBeVisible();
  // Não há barra de passos no resultado, e a página cabe no ecrã.
  await expect(page.getByRole("navigation", { name: "Passos" })).toHaveCount(0);
  await semScrollHorizontal(page);
});

test("vender como particular: diz quanto vale, mesmo sem preço em mente", async ({ browser, contextOptions, viewport }) => {
  const page = await comConta({ browser, contextOptions, viewport }, "particular");
  await page.goto("/vender/particular");
  await escolherClio(page);
  await page.getByRole("button", { name: "Continuar" }).click();
  await dizerIntencao(page, "Até 1 mês");
  await page.getByRole("button", { name: "Ver quanto vale" }).click();
  await expect(page.getByRole("region", { name: "Resultado" })).toContainText("€");
  await page.getByRole("button", { name: "Avaliar outro veículo" }).click();
  await expect(page.getByLabel("Marca", { exact: true })).toHaveValue("");
});

test("comprar como lojista: o lucro começa em % e as contas batem certo", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Lara Lucro");
  const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage();
  await page.goto("/comprar/profissional");
  await escolherClio(page);
  await page.getByRole("button", { name: "Continuar" }).click();

  const lucro = page.getByRole("textbox", { name: /ganhar/ });
  const percentagem = page.getByRole("radio", { name: /^% compra/ }), euros = page.getByRole("radio", { name: /^Valor fixo/ });
  await expect(percentagem).toBeChecked();
  await expect(lucro).toHaveValue("");
  await page.getByRole("button", { name: "Ver até quanto pagar" }).click();
  await expect(page.getByText("Indique quanto quer ganhar.")).toBeVisible();
  await lucro.fill("150");
  await page.getByRole("button", { name: "Ver até quanto pagar" }).click();
  await expect(page.locator("[aria-invalid=true]")).toHaveCount(1);
  // Trocar de unidade limpa o campo: 1.500 € não pode passar a 1.500%.
  await page.getByText("Valor fixo", { exact: true }).click();
  await expect(euros).toBeChecked();
  await lucro.fill("1500");
  await page.getByText("% compra", { exact: true }).click();
  await expect(lucro).toHaveValue("");
  await lucro.fill("15");
  await page.getByLabel(/Reparações e despesas/).fill("600");
  await semScrollHorizontal(page);
  await page.getByRole("button", { name: "Ver até quanto pagar" }).click();
  await expect(page.getByRole("heading", { name: "As contas" })).toBeVisible();
  await expect(page.getByText(/15% do custo, ou .+% do preço de venda/)).toBeVisible();

  // A mesma conta, feita aqui à parte: lucro = 15% de (compra + despesas), com 5% de desconto e IVA sobre a margem.
  // A consulta grava-se logo a seguir a mostrar o resultado.
  const guardadas = () => dados<{ valor: number; mercado: number }[]>(dono.api.get("/api/conta/consultas"));
  await expect.poll(async () => (await guardadas()).length).toBe(1);
  const [c] = await guardadas();
  const esperado = (c.mercado * 0.95 - 1.23 * 600 * 1.15) / (1 + 1.23 * 0.15);
  expect(Math.abs(c.valor - esperado)).toBeLessThan(1);
  // O PDF de cada consulta segue para o email da conta.
  expect((await lerEmail(dono.email, /^(?!Pedido de cliente).*(Clio|consulta|relatório|resultado)/i)).anexos.join()).toMatch(/\.pdf/);
});

test("vender como lojista um veículo já comprado, com lucro em % da venda e em euros", async ({ browser, contextOptions, viewport }) => {
  const page = await comConta({ browser, contextOptions, viewport }, "lojista");
  await page.goto("/vender/profissional");
  await escolherClio(page);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByText("Já comprei", { exact: true }).click();
  await page.getByLabel("Quanto pagou pelo veículo").fill("6000");
  // Ao vender, começa na percentagem da venda.
  await expect(page.getByRole("radio", { name: /^% venda/ })).toBeChecked();
  await page.getByRole("textbox", { name: /ganhar/ }).fill("15");
  await page.getByRole("button", { name: "Ver por quanto anunciar" }).click();
  await expect(page.getByText(/Lucro de .+% do custo, ou 15% do preço de venda/)).toBeVisible();
  await page.getByRole("button", { name: "Alterar dados" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByText("Valor fixo", { exact: true }).click();
  await page.getByRole("textbox", { name: /ganhar/ }).fill("1000");
  await page.getByRole("button", { name: "Ver por quanto anunciar" }).click();
  await expect(page.getByRole("heading", { name: "As contas" })).toBeVisible();
  await expect(page.getByText(/Lucro de 1\.000\s€: 16,7% do custo/)).toBeVisible();
});

test("comparar dois modelos", async ({ browser, contextOptions, viewport }) => {
  const page = await comConta({ browser, contextOptions, viewport }, "particular");
  await page.goto("/comparar");
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  await expect(page.locator("[aria-invalid=true]").first()).toBeVisible();
  for (const [grupo, marca, modelo] of [["1.º modelo", "Renault", "Clio"], ["2.º modelo", "Peugeot", "208"]]) {
    const g = page.getByRole("group", { name: grupo });
    await g.getByLabel("Marca").selectOption(marca);
    await g.getByLabel("Modelo", { exact: true }).selectOption(modelo);
  }
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Lado a lado" })).toBeVisible();
  await semScrollHorizontal(page);
});

test("calculadora: refaz as contas ao mudar os valores", async ({ browser, contextOptions, viewport }) => {
  const page = await comConta({ browser, contextOptions, viewport }, "lojista");
  await page.goto("/avancado");
  await escolherClio(page);
  await page.getByRole("button", { name: "Calcular" }).click();
  await page.getByText("Profissional", { exact: true }).click();
  const lucro = page.getByRole("textbox", { name: /ganhar|lucro/i });
  await lucro.fill("10");
  await expect(page.getByText(/: 10% do custo/)).toBeVisible();
  await lucro.fill("20");
  await expect(page.getByText(/: 20% do custo/)).toBeVisible();
  // O número fica, para se comparar com a mesma percentagem da venda.
  await page.getByText("% venda", { exact: true }).click();
  await expect(page.getByText(/ou 20% do preço de venda/)).toBeVisible();
  await expect(lucro).toHaveValue("20");
  // Cada lado guarda a sua escolha: a vender, começa na da venda.
  await page.getByText("% compra", { exact: true }).click();
  await page.getByText("Vou vender", { exact: true }).click();
  await expect(page.getByRole("radio", { name: /^% venda/ })).toBeChecked();
  await semScrollHorizontal(page);
});

test("comprar como profissional, sem querer lucro: só compara o preço, e reabre igual", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Nuno Próprio");
  const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage();
  await page.goto("/comprar/profissional");
  await escolherClio(page);
  await page.getByRole("button", { name: "Continuar" }).click();
  const visto = page.getByRole("switch", { name: /revender com lucro/ });
  await expect(visto).toBeChecked();
  await page.getByText("Vou comprar para revender com lucro").click();
  await expect(visto).not.toBeChecked();
  // Sem lucro, também não há IVA sobre a margem.
  await expect(page.getByRole("textbox", { name: /ganhar/ })).toHaveCount(0);
  await expect(page.getByRole("switch", { name: /IVA/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Ver se é bom preço" }).click();
  await expect(page.getByText("Indique o preço pedido.")).toBeVisible();
  // Voltar a pôr o visto traz os campos do lucro, sem o erro antigo.
  await visto.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("textbox", { name: /ganhar/ })).toBeVisible();
  await expect(page.getByText("Indique o preço pedido.")).toHaveCount(0);
  await page.keyboard.press("Space");
  await page.getByLabel("Preço pedido", { exact: true }).fill("15000");
  await semScrollHorizontal(page);
  await page.getByRole("button", { name: "Ver se é bom preço" }).click();
  const resultado = page.getByRole("region", { name: "Resultado" });
  await expect(resultado).toContainText(/Caro|Acima/);
  await expect(resultado).not.toContainText(/lucro|IVA/i);
  await expect(resultado.getByRole("heading", { name: "O que os anúncios mostram" })).toBeVisible();
  await expect(resultado.getByRole("heading", { name: "Posição do preço" })).toBeVisible();
  await semScrollHorizontal(page);

  await page.goto("/painel/consultas");
  await page.getByRole("link", { name: /Ver o resultado/ }).click();
  await expect(page.getByText("Consulta feita:")).toBeVisible();
  await expect(page.getByRole("region", { name: "Resultado" })).not.toContainText(/lucro/i);
});

test("calculadora: sem querer lucro, o máximo é o preço de mercado menos as reparações", async ({ browser, contextOptions, viewport }) => {
  const page = await comConta({ browser, contextOptions, viewport }, "lojista");
  await page.goto("/avancado");
  await escolherClio(page);
  await page.getByRole("button", { name: "Calcular" }).click();
  await page.getByText("Profissional", { exact: true }).click();
  await page.getByRole("textbox", { name: /ganhar/ }).fill("10");
  await page.getByText("Vou comprar para revender com lucro").click();
  await expect(page.getByRole("textbox", { name: /ganhar|poupar/ })).toHaveCount(0);
  await expect(page.getByText("Máximo a oferecer").first()).toBeVisible();
  await expect(page.getByText("Quanto quer poupar")).toHaveCount(0);
  await page.getByText("Vou vender", { exact: true }).click();
  await expect(page.getByRole("switch", { name: /revender com lucro/ })).toHaveCount(0);
  await semScrollHorizontal(page);
});

for (const { tipo, endereco } of [{ tipo: "particular", endereco: "/comprar/particular" }, { tipo: "lojista", endereco: "/comprar/profissional" }] as const) {
  test(`comprar sem saber o preço, com conta de ${tipo}: mostra o de mercado e reabre igual`, async ({ browser, contextOptions, viewport }) => {
    const dono = await criarConta(tipo, "Sara Semvalor");
    const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage();
    await page.goto(endereco);
    await escolherClio(page);
    await page.getByRole("button", { name: "Continuar" }).click();
    if (tipo === "lojista") await page.getByText("Vou comprar para revender com lucro").click();
    // As três opções estão à vista, e cada uma pede só o que é preciso.
    await expect(page.getByRole("radio", { name: "Preço certo" })).toBeChecked();
    await expect(page.getByLabel(/Reparações/)).toBeVisible();
    await page.getByRole("button", { name: "Ver se é bom preço" }).click();
    await expect(page.getByText("Indique o preço pedido.")).toBeVisible();
    await page.getByText("Intervalo", { exact: true }).click();
    await expect(page.getByRole("group", { name: "O seu orçamento" })).toBeVisible();
    await expect(page.getByLabel(/Reparações/)).toHaveCount(0);
    await page.getByText("Não sei", { exact: true }).click();
    await expect(page.getByRole("group", { name: "O seu orçamento" })).toHaveCount(0);
    await semScrollHorizontal(page);
    if (tipo === "particular") await dizerIntencao(page);
    await page.getByRole("button", { name: "Ver o preço de mercado" }).click();

    const resultado = page.getByRole("region", { name: "Resultado" });
    await expect(resultado).toContainText("Preço de mercado para este veículo");
    await expect(resultado.getByRole("heading", { name: "O que os anúncios mostram" })).toBeVisible();
    await expect(resultado).not.toContainText(/orçamento|NaN|undefined/);
    await semScrollHorizontal(page);

    await page.goto("/painel/consultas");
    await page.getByRole("link", { name: /Ver o resultado/ }).click();
    await expect(page.getByText("Consulta feita:")).toBeVisible();
    await page.getByRole("button", { name: "Alterar dados" }).click();
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByRole("radio", { name: "Não sei" })).toBeChecked();
  });
}
