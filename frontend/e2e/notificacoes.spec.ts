import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { abrirComo, agirNoProcesso, criarConsulta, criarConta, criarVendedor, dados } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

test("o vendedor pede avaliação e escreve: o responsável vê, abre, elimina e fica com a estrada livre", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Nuno Avisa"), rita = await criarVendedor(dono, "Rita Avisa"), { id } = await criarConsulta(rita);
  const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage(), sino = page.getByRole("button", { name: /^Notificações/ });
  await page.goto("/painel"); await expect(sino).toBeVisible();
  // O convite aceite já lá está: limpa-se para começar do zero.
  await sino.click(); await page.getByRole("button", { name: "Limpar todas" }).click(); await expect(page.getByText("Estrada livre.")).toBeVisible(); await page.keyboard.press("Escape");

  // Chegam sem recarregar a página.
  await agirNoProcesso(rita, id, { acao: "pedir" }); await expect(sino).toHaveAccessibleName("Notificações: 1 por ler");
  const { id: conversa } = await dados<{ id: string }>(rita.api.post("/api/chat/conversas/direta", { data: { pessoa: dono.id } }));
  for (const texto of ["Olá", "Pode ver a consulta?"]) await dados(rita.api.post(`/api/chat/conversas/${conversa}/mensagens`, { data: { chave: randomUUID(), texto } }));
  await expect(sino).toHaveAccessibleName("Notificações: 2 por ler");
  await sino.click(); await expect(page.getByText("Rita Avisa pediu a avaliação de Renault Clio de 2018.")).toBeVisible(); await semScrollHorizontal(page);

  // Ler a conversa tira o aviso dela.
  await page.getByRole("link", { name: /2 mensagens novas/ }).click(); await expect(page).toHaveURL(new RegExp(conversa));
  await expect.poll(async () => (await dados<{ tipo: string }[]>(dono.api.get("/api/notificacoes"))).map((n) => n.tipo)).toEqual(["avaliacao-pedida"]);
  await page.goto("/painel"); await sino.click(); await page.getByRole("button", { name: /^Eliminar: Avaliação pedida/ }).click();
  await expect(page.getByText("Estrada livre.")).toBeVisible(); await expect.poll(() => dados(dono.api.get("/api/notificacoes"))).toEqual([]);
});

test("com sessão, uma página que não existe não tem menu lateral e volta-se pela placa", async ({ browser, contextOptions, viewport }) => {
  const p = await criarConta("particular", "Eva Erra"), page = await (await abrirComo(browser, p, { ...contextOptions, viewport })).newPage(), menu = page.getByRole("complementary");
  await page.goto("/painel/consultas"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/painel/nao-existe"); await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  await expect(menu).toHaveCount(0); await expect(page.getByRole("link", { name: "Ir para o início" })).toHaveCount(0); await semScrollHorizontal(page);
  await page.getByRole("link", { name: "Voltar", exact: true }).click(); await expect(page).toHaveURL(/\/painel\/consultas$/);
});
