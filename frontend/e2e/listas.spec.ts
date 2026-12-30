import { expect, test, type Page } from "@playwright/test";
import { abrirComo, CLIO, criarConta, dados, type Pessoa } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

/** Consultas só com o preço, cada uma com outros quilómetros para não serem a mesma. */
async function encher(p: Pessoa, quantas: number) {
  for (let i = 0; i < quantas; i++) await dados(p.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: { ...CLIO, km: 50_000 + i * 1000 }, contas: null } }));
}
const titulos = (page: Page) => page.getByRole("region", { name: "Consultas", exact: true }).getByRole("listitem").filter({ has: page.getByRole("link", { name: /^Ver o resultado/ }) });
const estado = (page: Page) => page.getByRole("status").filter({ hasText: / de \d/ });

test("as consultas têm páginas: muda-se de página e de quantidade, e volta-se ao mesmo sítio", async ({ browser, contextOptions, viewport }) => {
  test.slow();
  const ana = await criarConta("particular", "Paula Páginas");
  await encher(ana, 21);
  const page = await (await abrirComo(browser, ana, { ...contextOptions, viewport })).newPage(), largo = viewport!.width > 1000;
  await page.goto("/painel/consultas");
  await expect(estado(page)).toHaveText("1 a 20 de 21");
  await expect(titulos(page)).toHaveCount(20);

  await page.getByRole("button", { name: "Seguinte" }).click();
  await expect(estado(page)).toHaveText("21 a 21 de 21");
  await expect(titulos(page)).toHaveCount(1);
  await expect(page).toHaveURL(/pagina=2/);
  await expect(page.getByRole("button", { name: "Seguinte" })).toBeDisabled();

  // Abrir uma consulta e voltar atrás no browser mostra a mesma página.
  await titulos(page).getByRole("link").click();
  await expect(page.getByRole("heading", { name: /^Resultado da (compra|venda)$/ })).toBeVisible();
  await page.goBack();
  await expect(estado(page)).toHaveText("21 a 21 de 21");

  // Cancelar a última linha da última página recua uma.
  await page.getByRole("button", { name: /^Ações para/ }).click();
  await page.getByRole("menuitem", { name: "Cancelar consulta" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar consulta" }).click();
  await expect(estado(page)).toHaveText("1 a 20 de 20");
  await expect(page.getByText("Canceladas (1)")).toBeVisible();

  // 10 por página, só com o teclado. A escolha fica para a próxima visita.
  await page.getByRole("radio", { name: "20 por página" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(estado(page)).toHaveText("1 a 10 de 20");
  await expect(titulos(page)).toHaveCount(10);
  if (largo) {
    await page.getByRole("button", { name: "Página 2", exact: true }).click();
    await expect(page.getByRole("button", { name: "Página 2", exact: true })).toHaveAttribute("aria-current", "page");
  } else {
    await page.getByRole("button", { name: "Seguinte" }).click();
    await expect(page.getByText("Página 2 de 2")).toBeVisible();
  }
  await expect(estado(page)).toHaveText("11 a 20 de 20");
  await semScrollHorizontal(page);
  await page.reload();
  await expect(estado(page)).toHaveText("11 a 20 de 20");

  // Um filtro volta à primeira página, e a pesquisa encontra o que não está à vista.
  await page.goto("/painel/consultas?pagina=99");
  await expect(estado(page)).toHaveText("11 a 20 de 20");
  await page.getByRole("combobox", { name: "Procurar nas suas consultas" }).fill("clio 70000");
  await expect(page.getByRole("option")).toHaveCount(1);
  // A que se cancelou já não aparece.
  await page.getByRole("combobox", { name: "Procurar nas suas consultas" }).fill("clio 50000");
  await expect(page.getByText("Nenhuma consulta com “clio 50000”.")).toBeVisible();
});

test("os filtros avançados abrem, conferem o que se escreve, somam-se e removem-se", async ({ browser, contextOptions, viewport }) => {
  test.slow();
  const ana = await criarConta("particular", "Fátima Filtros");
  await encher(ana, 12);
  const page = await (await abrirComo(browser, ana, { ...contextOptions, viewport })).newPage(), abrir = page.getByRole("button", { name: /Filtros avançados/ }), form = page.getByRole("form", { name: "Filtros avançados" });
  await page.goto("/painel/consultas");
  await expect(titulos(page)).toHaveCount(12); await expect(form).toBeHidden();
  await abrir.click(); await expect(form).toBeVisible();

  // Um intervalo ao contrário não filtra: marca o campo e leva lá o cursor.
  const km = form.getByRole("group", { name: "Quilómetros" }), aplicar = form.getByRole("button", { name: "Aplicar filtros" });
  await km.getByLabel("De").fill("60000"); await km.getByLabel("Até").fill("52000"); await aplicar.click();
  await expect(km.getByText("Tem de ser igual ou maior do que o primeiro.")).toBeVisible(); await expect(km.getByLabel("Até")).toBeFocused(); await expect(titulos(page)).toHaveCount(12);

  await km.getByLabel("De").fill("50000"); await form.getByLabel("Veículo").fill("clio"); await form.getByLabel("Veículo").press("Enter");
  await expect(page.getByText("3 consultas encontradas")).toBeVisible(); await expect(titulos(page)).toHaveCount(3);
  await expect(page).toHaveURL(/veiculo=clio&kmMin=50000&kmMax=52000/); await semScrollHorizontal(page);
  await page.reload(); await expect(titulos(page)).toHaveCount(3); await expect(form).toBeHidden();

  await page.getByRole("button", { name: /^Remover o filtro Quilómetros/ }).click(); await expect(titulos(page)).toHaveCount(12);
  await abrir.click(); await expect(km.getByLabel("De")).toHaveValue(""); await form.getByLabel("Veículo").fill("tesla"); await aplicar.click();
  await expect(page.getByText("Nenhuma consulta corresponde aos filtros.")).toBeVisible();
  await page.getByRole("button", { name: "Ver todas" }).click(); await expect(titulos(page)).toHaveCount(12); await expect(page).toHaveURL(/consultas$/);
});

test("os veículos à venda no painel têm páginas, e outro veículo começa na primeira", async ({ browser, contextOptions, viewport }) => {
  const ana = await criarConta("particular", "Vera Veículos"), page = await (await abrirComo(browser, ana, { ...contextOptions, viewport })).newPage();
  await page.goto("/painel");
  const mercado = page.getByRole("region", { name: "O mercado hoje" });
  await mercado.getByLabel("Marca", { exact: true }).selectOption("Renault");
  await mercado.getByLabel("Modelo", { exact: true }).selectOption("Clio");
  await expect(estado(page)).toHaveText(/^1 a 10 de/);
  await mercado.getByRole("button", { name: "Seguinte" }).click();
  await expect(estado(page)).toHaveText(/^11 a /);
  await mercado.getByLabel("Marca", { exact: true }).selectOption("Peugeot");
  await mercado.getByLabel("Modelo", { exact: true }).selectOption("208");
  await expect(estado(page)).toHaveText(/^1 a /);
  await semScrollHorizontal(page);
});
