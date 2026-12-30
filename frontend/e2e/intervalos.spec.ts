import { expect, test, type Page } from "@playwright/test";
import { abrirComo, comConta, criarConta, dados } from "./apoio/contas";
import { dizerIntencao, semScrollHorizontal } from "./apoio/pagina";

const PERGUNTA = "O intervalo de anos é muito largo";
const semQuilometrosExatos = async (page: Page) => { await page.getByText("Não sei os quilómetros exatos").click(); await page.getByLabel("Até", { exact: true }).last().fill("300000"); };

/** Renault, o modelo indicado e um intervalo de anos. */
async function escolher(page: Page, modelo: string, de: string, ate: string) {
  await page.getByLabel("Marca", { exact: true }).selectOption("Renault");
  await page.getByLabel("Modelo", { exact: true }).selectOption({ label: modelo });
  await page.getByText("Não sei o ano exato").click();
  const ano = page.getByRole("group", { name: "Ano", exact: true });
  await ano.getByLabel("De", { exact: true }).fill(de); await ano.getByLabel("Até", { exact: true }).fill(ate);
  await semQuilometrosExatos(page);
}
const contarPedidos = (page: Page, caminho: string) => { const p = { n: 0 }; page.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith(caminho)) p.n++; }); return p; };

test("vender com intervalos: 7 anos não pergunta, e diz se o mercado está no intervalo de preço", async ({ browser, contextOptions, viewport }) => {
  const page = await comConta({ browser, contextOptions, viewport }, "particular");
  await page.goto("/vender/particular");
  await escolher(page, "Clio", "2015", "2021");
  await semScrollHorizontal(page);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByText("Intervalo", { exact: true }).click(); await dizerIntencao(page);
  await page.getByLabel("De", { exact: true }).fill("9000"); await page.getByLabel("Até", { exact: true }).fill("100");
  await page.locator("form button[type=submit]").click();
  await expect(page.getByText("Tem de ser igual ou maior do que o primeiro.")).toBeVisible();
  await page.getByLabel("De", { exact: true }).fill("100"); await page.getByLabel("Até", { exact: true }).fill("900000");
  await page.locator("form button[type=submit]").click();
  await expect(page.getByText("Dentro do intervalo que pretende")).toBeVisible();
  await expect(page.getByText(PERGUNTA)).toHaveCount(0); await expect(page.getByText(/tão largo/)).toHaveCount(0);
  await expect(page.getByText(/Renault Clio de 2015 a 2021, até 300\.000\skm/).first()).toBeVisible();
  await semScrollHorizontal(page);
});

test("comprar com 8 anos: pergunta, deixa alterar sem pesquisar e avisa no resultado e na consulta reaberta", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("particular", "Ivo Intervalo");
  const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage(), pedidos = contarPedidos(page, "/api/avaliacoes");
  await page.goto("/comprar/particular");
  await escolher(page, "Todos os modelos", "2014", "2021");
  await expect(page.getByLabel("Versão")).toHaveCount(0);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByText("Intervalo", { exact: true }).click(); await dizerIntencao(page);
  await page.getByLabel("Até", { exact: true }).fill("15000");
  const pesquisar = page.locator("form button[type=submit]");
  await pesquisar.click();
  const janela = page.getByRole("dialog", { name: PERGUNTA });
  await expect(janela).toContainText("Escolheu veículos de 2014 a 2021 (8 anos).");
  await page.keyboard.press("Escape"); await expect(janela).toBeHidden();
  await pesquisar.click(); await janela.getByRole("button", { name: "Alterar o intervalo" }).click();
  await expect(page.getByRole("group", { name: "Ano", exact: true }).getByLabel("De", { exact: true })).toHaveValue("2014");
  expect(pedidos.n).toBe(0); expect(await dados<unknown[]>(dono.api.get("/api/conta/consultas"))).toHaveLength(0);
  // A janela sai com uma animação: enquanto não sai, há dois botões com este nome.
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Continuar" }).click(); await pesquisar.click(); await janela.getByRole("button", { name: "Continuar" }).click();
  const aviso = page.getByText(/^Pesquisou veículos de 2014 a 2021 \(8 anos\)\./);
  await expect(aviso).toBeVisible(); await expect(page.getByText(/orçamento/).first()).toBeVisible(); expect(pedidos.n).toBe(1);
  await semScrollHorizontal(page);
  await expect.poll(async () => (await dados<unknown[]>(dono.api.get("/api/conta/consultas"))).length).toBe(1);
  const [{ id }] = await dados<{ id: string }[]>(dono.api.get("/api/conta/consultas"));
  await page.goto(`/comprar/particular?passo=resultado&consulta=${id}`);
  await expect(aviso).toBeVisible(); await expect(janela).toHaveCount(0);
  await page.getByRole("button", { name: "Alterar dados" }).click();
  await expect(page.getByLabel("Modelo", { exact: true })).toHaveValue("*");
  await expect(page.getByRole("group", { name: "Ano", exact: true }).getByLabel("Até", { exact: true })).toHaveValue("2021");
});

test("calculadora: intervalo largo, com o cursor de volta ao ano", async ({ browser, contextOptions, viewport }) => {
  const page = await comConta({ browser, contextOptions, viewport }, "particular");
  const pedidos = contarPedidos(page, "/api/avaliacoes");
  await page.goto("/avancado");
  await escolher(page, "Todos os modelos", "2010", "2021");
  const janela = page.getByRole("dialog", { name: PERGUNTA });
  await page.getByRole("button", { name: "Calcular" }).click(); await janela.getByRole("button", { name: "Alterar o intervalo" }).click();
  await expect(page.getByRole("group", { name: "Ano", exact: true }).getByLabel("De", { exact: true })).toBeFocused(); expect(pedidos.n).toBe(0);
  await page.getByRole("button", { name: "Calcular" }).click(); await janela.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText(/^Pesquisou veículos de 2010 a 2021/)).toBeVisible(); await expect(page.getByText("Os veículos da sua pesquisa.")).toBeVisible();
  await semScrollHorizontal(page);
});

test("comparar todos os modelos de uma marca com um modelo, por intervalo", async ({ browser, contextOptions, viewport }) => {
  const page = await comConta({ browser, contextOptions, viewport }, "particular");
  await page.goto("/comparar");
  const [um, dois] = ["1.º modelo", "2.º modelo"].map((name) => page.getByRole("group", { name }));
  await um.getByLabel("Marca").selectOption("Renault"); await um.getByLabel("Modelo", { exact: true }).selectOption({ label: "Todos os modelos" });
  await um.getByText("Não sei o ano exato").click(); await um.getByLabel("De", { exact: true }).fill("2005");
  await dois.getByLabel("Marca").selectOption("Renault"); await dois.getByLabel("Modelo", { exact: true }).selectOption("Clio");
  await dois.getByLabel("Quilómetros (opcional)", { exact: true }).fill("90000");
  await semScrollHorizontal(page);
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  const janela = page.getByRole("dialog", { name: PERGUNTA });
  await expect(janela).toContainText("Escolheu Renault (todos os modelos) desde 2005."); await janela.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "Lado a lado" })).toBeVisible(); await expect(page.getByText(/pesquisou veículos desde 2005/)).toBeVisible();
  await expect(page.getByText(/cerca de 90\.000\skm/).first()).toBeVisible();
  await semScrollHorizontal(page);
});
