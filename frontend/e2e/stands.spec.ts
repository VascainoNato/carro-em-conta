import { expect, test } from "@playwright/test";
import { abrirComo, criarConsulta, criarConta, dados, lerEmail } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

test("o particular escolhe o stand, vê o que segue e o lojista recebe o pedido", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport }, marca = Date.now().toString(36), nome = `Zé ${marca}`, dono = await criarConta("lojista", nome), ana = await criarConta("particular", `Ana ${marca}`), { id } = await criarConsulta(ana, null);
  // Com um Clio na garagem, este stand fica entre os primeiros. O nome distingue-o dos de outros testes.
  await dados(dono.api.post("/api/garagem", { data: { marca: "Renault", modelo: "clio", ano: 2018, km: 88_000, combustivel: null, caixa: null, nome: null, aviso: "mensal", loja: { entradaEm: new Date().toISOString().slice(0, 10), precoCompra: null, despesas: 0, objetivo: null, objetivoEm: "euros", iva: true, custoDia: 0, anunciado: null } } }));
  const { stands } = await dados<{ stands: { id: string; nome: string }[] }>(ana.api.get(`/api/conta/consultas/${id}/stands`));
  expect(stands.length).toBeGreaterThan(0); expect(stands.length).toBeLessThanOrEqual(3);

  const page = await (await abrirComo(browser, ana, opcoes)).newPage(); await page.goto(`/comprar/particular?passo=resultado&consulta=${id}`);
  await page.getByRole("button", { name: "Escolher stands" }).click();
  const janela = page.getByRole("dialog", { name: "Partilhar com stands da zona" }); await expect(janela.getByText(ana.email)).toBeVisible(); await expect(janela.getByText(/Os preços e as contas desta consulta não são enviados/)).toBeVisible(); await semScrollHorizontal(page);
  await janela.getByRole("button", { name: /^Enviar a/ }).click(); await expect(page.getByText(/^Enviado a /)).toBeVisible(); await expect(page.getByRole("button", { name: "Escolher stands" })).toHaveCount(0);

  if (stands.some((s) => s.nome === `Stand ${nome}`)) {
    // Outros testes ao mesmo tempo também podem escrever a este stand.
    await expect(async () => { expect((await lerEmail(dono.email, /Pedido de cliente/)).texto).toContain(ana.email); }).toPass({ timeout: 30_000 });
    const dele = await (await abrirComo(browser, dono, opcoes)).newPage(); await dele.goto("/painel"); await dele.getByRole("button", { name: /Notificações/ }).click();
    await expect(dele.getByRole("link", { name: "Pedido de um cliente" }).filter({ hasText: ana.email })).toHaveAttribute("href", `mailto:${ana.email}`); await semScrollHorizontal(dele);
  }
});

test("quem escolhe nunca partilhar deixa de ver a opção, e a loja não a tem", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Rita Loja"), rui = await criarConta("particular", "Rui Privado"), opcoes = { ...contextOptions, viewport }, { id } = await criarConsulta(rui, null);
  const page = await (await abrirComo(browser, rui, opcoes)).newPage(); await page.goto("/painel/conta"); await page.getByText("Preferências", { exact: true }).click();
  await page.getByText("Nunca", { exact: true }).click(); await expect(page.getByText("Preferência guardada.")).toBeVisible(); await semScrollHorizontal(page);
  await page.goto(`/comprar/particular?passo=resultado&consulta=${id}`); await expect(page.getByRole("button", { name: "Guardar na garagem" })).toBeVisible(); await expect(page.getByRole("button", { name: "Escolher stands" })).toHaveCount(0);
  expect((await rui.api.post(`/api/conta/consultas/${id}/stands`, { data: { stands: [dono.id] } })).status()).toBe(403);
  const dela = await (await abrirComo(browser, dono, opcoes)).newPage(); await dela.goto("/painel/conta"); await expect(dela.getByRole("button", { name: "Guardar alterações" })).toBeVisible(); await expect(dela.getByText("Partilhar com stands da zona")).toHaveCount(0);
});
