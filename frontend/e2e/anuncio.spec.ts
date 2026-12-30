import { expect, test, type Page } from "@playwright/test";
import { abrirComo, CLIO, criarConta, dados, lerPdf, type Pessoa } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

/** Um link que nunca está no banco de QA. */
const FORA = "https://www.olx.pt/d/anuncio/renault-clio-IDe2eNaoExiste.html";
interface Vista { parecidos: number; veiculos: { id: string; url: string; preco: number }[] }
const mercadoDe = (p: Pessoa, anuncio?: string) => dados<Vista>(p.api.post("/api/avaliacoes", { data: { ...CLIO, preco: 9000, ...(anuncio && { anuncio }) } }));

async function lerLink(page: Page, link: string) {
  await page.getByLabel("Link do anúncio").fill(link);
  await page.getByRole("button", { name: "Continuar" }).click();
}

for (const tipo of ["particular", "lojista"] as const) test(`${tipo}: um anúncio que já temos vê-se no mercado, sem contar para a média`, async ({ browser, contextOptions, viewport }) => {
  const pessoa = await criarConta(tipo, "Ada Anúncio"), { parecidos, veiculos } = await mercadoDe(pessoa), nosso = veiculos[0];
  expect((await mercadoDe(pessoa, nosso.url)).parecidos).toBeLessThan(parecidos);
  const page = await (await abrirComo(browser, pessoa, { ...contextOptions, viewport })).newPage();
  await page.goto("/comparar"); await page.getByText("Avaliar um anúncio", { exact: true }).click();
  await expect(page).toHaveURL(/\/comparar\?ver=anuncio$/); await semScrollHorizontal(page);
  await page.getByRole("button", { name: "Continuar" }).click(); await expect(page.getByText("Cole o link completo do anúncio.")).toBeVisible();

  await lerLink(page, nosso.url);
  await expect(page.getByText(/^Encontrámos este anúncio/)).toBeVisible(); await expect(page.getByText("Preço no anúncio")).toBeVisible(); await expect(page.getByText("À venda", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Marca", { exact: true })).toHaveValue("Renault"); await expect(page.getByLabel("Ano", { exact: true })).not.toHaveValue("");
  await semScrollHorizontal(page);
  await page.getByRole("button", { name: "Comparar com o mercado" }).click();

  const resultado = page.getByRole("region", { name: "Resultado" });
  await expect(page.getByRole("heading", { name: "Resultado do anúncio" })).toBeVisible(); await expect(resultado).toContainText(/Abaixo do mercado|Dentro do mercado|Acima do mercado/);
  await expect(page.getByRole("heading", { name: "Posição do preço" })).toBeVisible(); await expect(resultado).toContainText("Este anúncio:");
  await expect(page.getByRole("heading", { name: "Este anúncio" })).toBeVisible(); await expect(page.getByRole("link", { name: "Ver o anúncio" })).toHaveAttribute("href", nosso.url);
  await expect(page.locator(`main a[href="${nosso.url}"]`)).toHaveCount(1); // Só o dele: não está entre os semelhantes.
  await expect(page.getByRole("navigation", { name: "Passos" })).toHaveCount(0); await semScrollHorizontal(page);

  // Fica no histórico, e abre no mesmo sítio.
  await page.goto("/painel/consultas"); await expect(page.getByRole("listitem").filter({ hasText: "Renault Clio" }).getByText("Anúncio", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Ver o resultado/ }).first().click(); await expect(page).toHaveURL(/\/comparar\?ver=anuncio&passo=resultado&consulta=/); await expect(resultado).toContainText("Este anúncio:");
  const [{ id }] = await dados<{ id: string }[]>(pessoa.api.get("/api/conta/consultas?tipo=anuncio"));
  const pdf = await pessoa.api.post("/pdf", { data: { consulta: id } });
  expect(await lerPdf(await pdf.body())).toContain("O preço deste anúncio");
});

test("um anúncio que não temos: lê-se o texto, corrige-se e compara-se, e o texto não fica em lado nenhum", async ({ browser, contextOptions, viewport }) => {
  const pessoa = await criarConta("particular", "Tó Texto"), page = await (await abrirComo(browser, pessoa, { ...contextOptions, viewport })).newPage();
  await page.goto("/comparar?ver=anuncio"); await lerLink(page, `${FORA}?utm_source=x`);
  await expect(page.getByText(/^Ainda não temos este anúncio/)).toBeVisible();
  await page.getByLabel(/Título ou texto do anúncio/).fill("Renault Clio 2018\n9.000 €\n90.000 km\nFalar com Zulmira 912345678"); await semScrollHorizontal(page);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Lemos os dados do anúncio")).toBeVisible();
  await expect(page.getByLabel("Modelo", { exact: true })).toHaveValue("Clio"); await expect(page.getByLabel("Ano", { exact: true })).toHaveValue("2018"); await expect(page.getByLabel("Quilómetros (opcional)", { exact: true })).toHaveValue("90.000");
  await page.getByLabel("Preço do anúncio", { exact: true }).fill(""); await page.getByRole("button", { name: "Comparar com o mercado" }).click(); await expect(page.getByText("Indique o preço do anúncio.")).toBeVisible();
  await page.getByLabel("Preço do anúncio", { exact: true }).fill("99000"); await page.getByRole("button", { name: "Comparar com o mercado" }).click();
  await expect(page.getByRole("region", { name: "Resultado" })).toContainText("Acima do mercado"); await expect(page.getByText("Ainda não temos o histórico deste anúncio.")).toBeVisible();
  const guardado = await (await pessoa.api.get("/api/conta/consultas")).text(); expect(guardado).toContain(FORA); expect(guardado).not.toMatch(/Zulmira|912345678|utm_source/);
});

test("sem veículos semelhantes, diz que não foi possível comparar", async ({ browser, contextOptions, viewport }) => {
  const page = await (await abrirComo(browser, await criarConta("particular", "Sem Dados"), { ...contextOptions, viewport })).newPage();
  await page.goto("/comparar?ver=anuncio"); await lerLink(page, FORA); await expect(page.getByText(/^Ainda não temos este anúncio/)).toBeVisible();
  await page.getByLabel(/Título ou texto do anúncio/).fill("Renault Clio 1955, 9.000 €"); await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Comparar com o mercado" }).click();
  await expect(page.getByRole("region", { name: "Resultado" })).toContainText("Não foi possível fazer a comparação, por falta de dados"); await semScrollHorizontal(page);
});

test("sem sessão, lê-se o anúncio mas o resultado pede conta", async ({ page }) => {
  // Espera que a página responda: o teste escreve mais depressa do que ela abre.
  await page.goto("/comparar?ver=anuncio", { waitUntil: "networkidle" }); await lerLink(page, FORA); await expect(page.getByText(/^Ainda não temos este anúncio/)).toBeVisible();
  await page.getByLabel(/Título ou texto do anúncio/).fill("Renault Clio 2018, 90.000 km, 9.000 €"); await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Comparar com o mercado" }).click();
  await expect(page.getByRole("dialog", { name: "A sua consulta está guardada" })).toBeVisible(); await expect(page.getByRole("region", { name: "Resultado" })).toHaveCount(0);
});

test("mudar de separador começa de novo e o comparador continua igual", async ({ page }) => {
  await page.goto("/comparar?ver=anuncio"); await page.getByLabel("Link do anúncio").fill(FORA);
  await page.getByText("Comparar veículos", { exact: true }).first().click(); await expect(page).toHaveURL(/\/comparar$/); await expect(page.getByRole("group", { name: "1.º modelo" })).toBeVisible();
  await page.getByText("Avaliar um anúncio", { exact: true }).first().click(); await expect(page.getByLabel("Link do anúncio")).toHaveValue(""); await semScrollHorizontal(page);
});
