import { expect, test } from "@playwright/test";
import { abrirComo, criarConsulta, criarConta, criarVendedor, dados } from "./apoio/contas";
import { confirmarScroll } from "./apoio/pagina";

/** O chat tranca a altura da página, e o Next guarda-o escondido depois de se sair dele. */
test("depois de passar pelo chat, os relatórios continuam a deslizar", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Dora Scroll"), vendedor = await criarVendedor(dono, "Vasco Scroll");
  const consulta = await criarConsulta(dono);
  const { id: conversa } = await dados<{ id: string }>(dono.api.post("/api/chat/conversas/direta", { data: { pessoa: vendedor.id } }));
  await dados(dono.api.post(`/api/chat/conversas/${conversa}/consultas`, { data: { chave: crypto.randomUUID(), consulta: consulta.id, texto: "" } }));

  const page = await (await abrirComo(browser, vendedor, { ...contextOptions, viewport })).newPage();
  await page.goto(`/painel/chat?conversa=${conversa}`);
  await page.getByRole("link", { name: "Ver análise" }).click();
  await expect(page.getByRole("heading", { name: /^Resultado da (compra|venda)$/ })).toBeVisible();
  await confirmarScroll(page);

  const doDono = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage();
  await doDono.goto("/painel/chat");
  await expect(doDono.getByRole("heading", { name: /mensagens|chat|conversas/i }).first()).toBeVisible();
  // Pelo menu, sem voltar a carregar a página.
  await doDono.evaluate(() => (document.querySelector('a[href="/painel/consultas"]') as HTMLAnchorElement).click());
  await doDono.getByRole("link", { name: /Ver o resultado/ }).first().click();
  await expect(doDono.getByRole("heading", { name: /^Resultado da (compra|venda)$/ })).toBeVisible();
  await confirmarScroll(doDono);
});
