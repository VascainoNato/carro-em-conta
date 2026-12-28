import { expect, test } from "@playwright/test";
import { abrirComo, criarConsulta, criarConta, criarVendedor, dados, lerEmail } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";
import { EQUIPA } from "./apoio/ambiente";

test("o particular guarda o carro de um resultado, vê o preço e remove-o", async ({ browser, contextOptions, viewport }) => {
  const ana = await criarConta("particular", "Ana Guarda"), { id } = await criarConsulta(ana, null), page = await (await abrirComo(browser, ana, { ...contextOptions, viewport })).newPage();
  await page.goto(`/comprar/particular?passo=resultado&consulta=${id}`);
  await page.getByRole("button", { name: "Guardar na garagem" }).click(); await page.getByRole("link", { name: "Ver o carro" }).click();
  const aberto = page.getByRole("dialog", { name: "Renault Clio" }); await expect(aberto.getByText("Preço de mercado", { exact: true })).toBeVisible(); await expect(aberto.getByText("As contas do stand")).toHaveCount(0); await semScrollHorizontal(page);
  await aberto.getByRole("button", { name: "Alterar" }).click();
  const janela = page.getByRole("dialog", { name: "Alterar o carro" }); await expect(janela.getByLabel("Ano", { exact: true })).toHaveValue("2018"); await semScrollHorizontal(page);
  await janela.getByRole("button", { name: "Continuar" }).click(); await janela.getByLabel("Nome (opcional)").fill("O da família"); await semScrollHorizontal(page); await janela.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Alterações guardadas.")).toBeVisible(); await expect(page.getByRole("heading", { level: 1, name: "Minha garagem" })).toBeVisible();
  await page.getByRole("button", { name: "O da família" }).click(); await expect(page).toHaveURL(/carro=/);
  // O botão de voltar do browser fecha o carro, e não a garagem.
  await page.goBack(); await expect(page.getByRole("dialog")).toHaveCount(0); await expect(page).toHaveURL(/\/painel\/garagem$/);
  await page.getByRole("button", { name: "O da família" }).click(); await page.getByRole("button", { name: "Remover da garagem" }).click();
  await page.getByRole("dialog", { name: "Remover da garagem?" }).getByRole("button", { name: "Remover", exact: true }).click(); await expect(page.getByText("A garagem está vazia")).toBeVisible();
});

test("a loja junta um carro, filtra os parados e envia o stock", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Gil Stock"), rui = await criarVendedor(dono, "Rui Vende"), opcoes = { ...contextOptions, viewport }, page = await (await abrirComo(browser, dono, opcoes)).newPage();
  await page.goto("/painel/garagem"); await expect(page.getByText("A garagem está vazia")).toBeVisible();
  await page.getByRole("button", { name: "Adicionar carro" }).click();
  const janela = page.getByRole("dialog", { name: "Adicionar um carro" }), ha = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
  await janela.getByLabel("Marca", { exact: true }).selectOption("Renault"); await janela.getByLabel("Modelo", { exact: true }).selectOption("Clio"); await janela.getByText("Não sei o ano exato").click(); await janela.getByLabel("De", { exact: true }).fill("2017"); await janela.getByLabel("Até", { exact: true }).fill("2019"); await semScrollHorizontal(page);
  await janela.getByRole("button", { name: "Continuar" }).click(); await janela.getByText("Não sei (Quilómetros)").click(); await expect(janela.getByLabel("Quilómetros", { exact: true })).toBeDisabled(); await semScrollHorizontal(page);
  await janela.getByRole("button", { name: "Continuar" }).click(); await janela.getByText("Não sei (Despesas)").click();
  await janela.getByLabel("Entrou no stand em").fill(ha(65)); await janela.getByLabel("Preço de compra", { exact: true }).fill("6000"); await janela.getByLabel("Custo por dia parado", { exact: true }).fill("4"); await semScrollHorizontal(page);
  await janela.getByRole("button", { name: "Adicionar" }).click(); await expect(page.getByText("Carro adicionado à garagem.")).toBeVisible(); await expect(page.getByText("Há 65 dias no stand")).toBeVisible();
  expect((await dados<{ anoMin: number; anoMax: number; km: number | null; loja: { despesas: number | null; custoDia: number } }[]>(dono.api.get("/api/garagem")))[0]).toMatchObject({ anoMin: 2017, anoMax: 2019, km: null, loja: { despesas: null, custoDia: 4 } });
  await page.getByText("60 dias ou mais (1)").click(); await expect(page.getByRole("button", { name: "Renault Clio" })).toBeVisible();
  await page.getByText("90 dias ou mais (0)").click(); await expect(page.getByText("Nenhum carro está há tanto tempo no stand.")).toBeVisible(); await semScrollHorizontal(page);

  await page.getByRole("button", { name: "Enviar ficheiro" }).click(); const stock = page.getByRole("dialog", { name: "Enviar o ficheiro do stock" });
  await stock.getByLabel("Ficheiro do stock").setInputFiles({ name: "stock.csv", mimeType: "text/csv", buffer: Buffer.from("marca;modelo;ano\nRenault;clio;2018\n") });
  await expect(stock.getByText("Recebido", { exact: true })).toBeVisible(); expect((await lerEmail(EQUIPA, /Gil Stock/)).anexos).toContain("stock.csv");

  // O vendedor vê os mesmos carros, sem os poder mudar.
  const [carro] = await dados<{ id: string }[]>(rui.api.get("/api/garagem")), dele = await (await abrirComo(browser, rui, opcoes)).newPage();
  await dele.goto(`/painel/garagem?carro=${carro.id}`); await expect(dele.getByText(/Só o responsável e os gerentes/)).toBeVisible(); await expect(dele.getByRole("button", { name: "Alterar" })).toHaveCount(0);
  expect((await rui.api.delete(`/api/garagem/${carro.id}`)).status()).toBe(403);
});
