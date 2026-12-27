import { expect, test } from "@playwright/test";
import { abrirComo, criarConta, criarVendedor } from "./apoio/contas";
import { confirmarScroll, semScrollHorizontal } from "./apoio/pagina";

test("mensagens a dois e em grupo, e quem está de fora não as vê", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport };
  const dono = await criarConta("lojista", "Dário Chat"), [ana, bruno, carla] = await Promise.all(["Ana Chat", "Bruno Chat", "Carla Chat"].map((n) => criarVendedor(dono, n)));
  const [pAna, pBruno, pCarla] = await Promise.all([ana, bruno, carla].map(async (p) => (await abrirComo(browser, p, opcoes)).newPage()));
  await Promise.all([pAna, pBruno, pCarla].map((p) => p.goto("/painel/chat")));

  await pAna.getByRole("button", { name: "Nova conversa" }).first().click();
  await pAna.getByRole("dialog", { name: "Nova conversa" }).getByRole("button", { name: /Bruno Chat/ }).click();
  await pAna.getByRole("textbox", { name: "Mensagem" }).fill("Bom dia, Bruno");
  await pAna.getByRole("button", { name: "Enviar", exact: true }).click();
  // Chega sem o Bruno atualizar a página.
  await pBruno.getByRole("button", { name: /Ana Chat.*Bom dia, Bruno/ }).click();
  await expect(pBruno.getByRole("log").getByText("Bom dia, Bruno")).toBeVisible();
  await semScrollHorizontal(pBruno);

  const pDono = await (await abrirComo(browser, dono, opcoes)).newPage();
  await pDono.goto("/painel/chat");
  await pDono.getByRole("button", { name: "Novo grupo" }).click();
  const janela = pDono.getByRole("dialog", { name: "Novo grupo" });
  await janela.getByLabel("Nome do grupo").fill("Equipa das compras");
  await janela.getByText("Ana Chat").click();
  await janela.getByText("Bruno Chat").click();
  await janela.getByRole("button", { name: "Criar grupo" }).click();
  await pDono.getByRole("textbox", { name: "Mensagem" }).fill("Reunião às 10h");
  await pDono.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(pDono.getByRole("log").getByText("Reunião às 10h")).toBeVisible();

  await pCarla.reload();
  await expect(pCarla.getByRole("button", { name: /Toda a loja/ })).toBeVisible();
  await expect(pCarla.getByRole("button", { name: /Equipa das compras|Ana Chat|Bruno Chat/ })).toHaveCount(0);
  const conversas = (await (await ana.api.get("/api/chat/conversas")).json()).dados as { id: string; tipo: string }[];
  for (const c of conversas.filter((x) => x.tipo !== "geral")) expect((await carla.api.get(`/api/chat/conversas/${c.id}/mensagens`)).ok()).toBe(false);
});

test("depois do chat, todas as páginas da conta e das ferramentas deslizam", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Sílvia Desliza");
  const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport: { ...viewport!, height: 500 } })).newPage();
  for (const caminho of ["/painel", "/comprar/profissional", "/vender/profissional", "/comparar", "/avancado", "/painel/conta"]) {
    await page.goto("/painel/chat");
    await expect(page.getByRole("heading", { name: "Chat", level: 1 })).toBeVisible();
    // Por uma ligação da página, sem voltar a carregar: só assim o chat fica guardado por trás.
    await page.evaluate((c) => {
      const a = document.querySelector<HTMLAnchorElement>(`a[href="${c}"]`) ?? document.querySelector<HTMLAnchorElement>('a[href="/painel"]')!;
      a.click();
    }, caminho);
    await expect(page).not.toHaveURL(/chat/);
    await confirmarScroll(page);
  }
});
