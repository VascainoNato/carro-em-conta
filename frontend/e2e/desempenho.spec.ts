import { expect, test } from "@playwright/test";
import { abrirComo, agirNoProcesso, criarConsulta, criarConta, criarVendedor } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

test("o desempenho mostra os negócios da equipa e de cada pessoa", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Dina Mede"), rui = await criarVendedor(dono, "Rui Vende"), eva = await criarVendedor(dono, "Eva Perde");
  const [a, b] = [await criarConsulta(rui), await criarConsulta(eva)];
  await agirNoProcesso(rui, a.id, { acao: "propor" }); await agirNoProcesso(rui, a.id, { acao: "fechar", precoFinal: 5000 }); await agirNoProcesso(eva, b.id, { acao: "perder", motivo: "financiamento" });
  const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage();
  await page.goto("/painel/colaboradores");
  await page.getByText("Desempenho", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Desempenho", level: 1 })).toBeVisible();
  const resumo = page.getByRole("region", { name: "Resumo" });
  await expect(resumo.getByText("50%")).toBeVisible(); await expect(page.getByText("Financiamento").first()).toBeVisible();
  await semScrollHorizontal(page);
  await page.getByRole("button", { name: "Ver só o desempenho de Eva Perde" }).click(); await expect(resumo.getByText("0%", { exact: true })).toBeVisible(); await page.getByRole("button", { name: "Ver toda a equipa" }).click();
  await page.getByRole("combobox", { name: /^De/ }).selectOption(rui.id);
  await expect(resumo.getByText("100%")).toBeVisible(); await expect(page.getByText("Financiamento")).toHaveCount(0);
});
