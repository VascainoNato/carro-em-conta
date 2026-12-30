import { expect, test } from "@playwright/test";
import { abrirComo, criarConta, criarGerente, criarVendedor, lerEmail } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

test("o gerente vê o mercado da zona, cria um aviso e elimina-o", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Dina Zona"), gil = await criarGerente(dono, "Gil Zona"), opcoes = { ...contextOptions, viewport }, page = await (await abrirComo(browser, gil, opcoes)).newPage();
  await page.goto("/painel"); await expect(page.getByRole("heading", { name: "Mercado da zona: Porto" })).toBeVisible(); await semScrollHorizontal(page);
  await page.getByRole("link", { name: "Ver o mercado" }).click(); await expect(page.getByRole("heading", { level: 1, name: "Mercado da zona" })).toBeVisible();
  for (const nome of ["Mais anunciados", "Menos anunciados", "Saem depressa", "Saem depressa com pouca oferta", "Há mais tempo à venda", "Subidas de preço", "Descidas de preço"]) {
    await page.getByText(nome, { exact: true }).first().click(); await expect(page.getByRole("heading", { level: 2, name: `${nome}: Porto`, exact: true })).toBeVisible(); await semScrollHorizontal(page);
  }
  const zona = page.getByLabel("Zona", { exact: true }); await zona.selectOption("Madeira"); await expect(page.getByRole("heading", { level: 2, name: "Descidas de preço: Madeira" })).toBeVisible();
  await page.getByText("Mais anunciados", { exact: true }).first().click(); await page.getByRole("button", { name: "Filtros avançados" }).click(); const filtros = page.getByRole("form", { name: "Filtros avançados" });
  await filtros.getByText("Combustível", { exact: true }).click(); await filtros.getByRole("button", { name: "Aplicar filtros" }).click(); await expect(filtros.getByText("Escolha o combustível.")).toBeVisible(); await semScrollHorizontal(page);
  await filtros.getByRole("combobox", { name: "Combustível" }).selectOption("diesel"); await filtros.getByRole("button", { name: "Aplicar filtros" }).click(); await zona.selectOption("Portugal inteiro"); await expect(page.getByRole("heading", { level: 2, name: "Mais anunciados: Portugal inteiro" })).toBeVisible();
  await page.getByRole("button", { name: "Remover o filtro Combustível: Diesel" }).click(); await page.getByRole("button", { name: "Filtros avançados" }).click();
  await page.getByRole("button", { name: /^Criar aviso para / }).first().click(); const janela = page.getByRole("dialog", { name: "Criar um aviso" }); await expect(janela.getByLabel("Marca", { exact: true })).not.toHaveValue("");
  await janela.getByLabel("Do ano (opcional)").fill("2020"); await janela.getByLabel("Até ao ano (opcional)").fill("2018"); await janela.getByRole("button", { name: "Criar" }).click(); await expect(janela.getByText("Indique um ano igual ou posterior ao primeiro.")).toBeVisible(); await semScrollHorizontal(page);
  await janela.getByLabel("Até ao ano (opcional)").fill("2023"); await janela.getByRole("button", { name: "Criar" }).click(); await expect(page.getByText(/^Aviso criado\. /)).toBeVisible(); await expect(page.getByRole("button", { name: /^Aviso criado para .*Ligado\. Desligar$/ })).toHaveCount(1); await semScrollHorizontal(page);
  expect((await lerEmail(gil.email, /^Aviso criado: /)).texto).toContain("/painel/mercado");
  const avisos = page.getByRole("region", { name: "Os seus avisos" }); await avisos.getByRole("button", { name: /^Ações para o aviso de / }).click();
  await page.getByRole("menuitem", { name: "Eliminar aviso" }).click(); await page.getByRole("dialog", { name: "Eliminar o aviso?" }).getByRole("button", { name: "Eliminar", exact: true }).click();
  await expect(page.getByText("Aviso eliminado.")).toBeVisible(); await expect(avisos.getByText(/Ainda não tem avisos/)).toBeVisible();

  await page.goto("/painel/conta"); await page.getByText("Preferências", { exact: true }).click(); await expect(page.getByText("Resumo semanal da loja")).toBeVisible(); await page.getByText("Resumo semanal da loja").click(); await expect(page.getByText("Preferência guardada.")).toBeVisible(); await semScrollHorizontal(page);
});

test("o particular vê a sua zona, segue um modelo e muda para as solicitações", async ({ browser, contextOptions, viewport }) => {
  const ana = await criarConta("particular", "Ana Zona"), page = await (await abrirComo(browser, ana, { ...contextOptions, viewport })).newPage();
  await page.goto("/painel/mercado"); await expect(page.getByRole("heading", { level: 2, name: "Mais anunciados: Porto" })).toBeVisible(); await semScrollHorizontal(page);
  await page.getByLabel("Zona", { exact: true }).selectOption("Lisboa"); await expect(page.getByRole("heading", { level: 2, name: "Mais anunciados: Lisboa" })).toBeVisible();
  await page.getByRole("button", { name: /^Criar aviso para / }).first().click(); await page.getByRole("dialog", { name: "Criar um aviso" }).getByRole("button", { name: "Criar" }).click(); await expect(page.getByText(/^Aviso criado\. /)).toBeVisible();
  const avisos = page.getByRole("region", { name: "Os seus avisos" }); await avisos.getByRole("button", { name: /^Ações para o aviso de / }).click(); await page.getByRole("menuitem", { name: "Ver evolução e anúncios" }).click();
  const evolucao = avisos.getByRole("region", { name: /^Evolução e anúncios novos: / }); await evolucao.getByText("Anúncios", { exact: true }).first().click(); await semScrollHorizontal(page); await evolucao.getByRole("button", { name: "Fechar" }).click(); await expect(evolucao).toHaveCount(0);
  await page.getByText("Solicitações", { exact: true }).first().click(); await expect(page).toHaveURL(/ver=solicitacoes/); await expect(page.getByRole("heading", { level: 1, name: "Solicitações" })).toBeVisible(); await semScrollHorizontal(page);
  await page.goto("/painel/conta"); await page.getByText("Preferências", { exact: true }).click(); await expect(page.getByText("Resumo semanal da loja")).toHaveCount(0);
});

test("o vendedor não vê o mercado da zona", async ({ browser, contextOptions, viewport }) => {
  const rui = await criarVendedor(await criarConta("lojista", "Lia Fecha"), "Rui Fora"), page = await (await abrirComo(browser, rui, { ...contextOptions, viewport })).newPage();
  await page.goto("/painel/mercado"); await expect(page.getByText(/Só o responsável e os gerentes de uma loja/)).toBeVisible(); expect((await rui.api.get("/api/zona")).status()).toBe(403);
});
