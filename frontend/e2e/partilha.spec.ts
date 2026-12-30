import { expect, test, type Page } from "@playwright/test";
import { abrirComo, criarConsulta, criarConta, criarVendedor, dados, lerPdf } from "./apoio/contas";
import { confirmarScroll, semScrollHorizontal } from "./apoio/pagina";

const abrirPartilha = async (page: Page, consulta: string) => {
  await page.goto(`/comprar/profissional?passo=resultado&consulta=${consulta}`);
  await page.getByRole("button", { name: "Partilhar" }).click();
  return page.getByRole("dialog", { name: "Partilhar o resultado" });
};

test("enviar a um colega: recebe em privado, sem o lucro, e mais nenhum vendedor a abre", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport };
  const dono = await criarConta("lojista", "Dina Partilha"), [ana, bruno, carla] = await Promise.all(["Ana Vende", "Bruno Vende", "Carla Vende"].map((n) => criarVendedor(dono, n)));
  const consulta = await criarConsulta(ana, { operacao: "comprar", objetivo: 1234, reparacao: 567, preco: 8901, iva: true });

  const page = await (await abrirComo(browser, ana, opcoes)).newPage();
  const janela = await abrirPartilha(page, consulta.id);
  // Ninguém vem marcado, e abrir a janela não cria nenhum link.
  await expect(janela.getByRole("button", { name: "Enviar" })).toBeDisabled();
  await expect(janela.getByText("Toda a loja")).toHaveCount(0);
  expect(await dados(ana.api.get("/api/conta/partilhas"))).toEqual([]);
  await janela.getByText("Só o preço de mercado", { exact: true }).click();
  await janela.getByText("Bruno Vende").click();
  await semScrollHorizontal(page);
  await janela.getByRole("button", { name: "Enviar" }).click();
  await expect(janela.getByText("Enviado a Bruno Vende.")).toBeVisible({ timeout: 30_000 });

  const deles = await (await abrirComo(browser, bruno, opcoes)).newPage();
  await deles.goto("/painel/chat");
  await deles.getByRole("button", { name: /Ana Vende/ }).or(deles.getByRole("link", { name: /Ana Vende/ })).first().click();
  await deles.getByRole("link", { name: "Ver análise" }).click();
  await expect(deles.getByRole("heading", { name: /^Resultado da (compra|venda)$/ })).toBeVisible();
  await expect(deles.getByRole("heading", { name: "Preços no mercado" })).toBeVisible();
  await expect(deles.getByRole("heading", { name: "As contas" })).toHaveCount(0);
  await expect(deles.getByRole("main")).not.toContainText(/Lucro|1\.234|567 €|8\.901/);
  await confirmarScroll(deles);

  const recebida = await (await bruno.api.get(`/api/conta/consultas/${consulta.id}`)).text();
  expect(recebida).not.toMatch(/1234|8901|"contas":\{|"simulacao":\{/);
  // O PDF que seguiu na conversa também não.
  const conversa = (await dados<{ id: string; tipo: string }[]>(bruno.api.get("/api/chat/conversas"))).find((c) => c.tipo === "direta")!;
  const [mensagem] = await dados<{ anexo: { id: string } }[]>(bruno.api.get(`/api/chat/conversas/${conversa.id}/mensagens`));
  const pdf = await lerPdf(await (await bruno.api.get(`/api/chat/anexos/${mensagem.anexo.id}`)).body());
  expect(pdf).toMatch(/Renault Clio/);
  expect(pdf).not.toMatch(/lucro|1\.234|567 €|8\.901/i);
  expect((await carla.api.get(`/api/chat/anexos/${mensagem.anexo.id}`)).ok()).toBe(false);
  expect((await carla.api.get(`/api/conta/consultas/${consulta.id}`)).status()).toBe(404);
  // O responsável vê todas as da loja, com as contas.
  expect((await dados<{ contas: { objetivo: number } }>(dono.api.get(`/api/conta/consultas/${consulta.id}`))).contas.objetivo).toBe(1234);
});

test("link para fora: começa sem o lucro, abre sem conta, desliza e pode ser revogado", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport };
  const dono = await criarConta("lojista", "Duarte Link"), consulta = await criarConsulta(dono);
  const page = await (await abrirComo(browser, dono, opcoes)).newPage();
  const janela = await abrirPartilha(page, consulta.id);
  await janela.getByText("Link público").click();
  await expect(janela.getByRole("radio", { name: "Só o preço de mercado" })).toBeChecked();
  const link = janela.getByRole("textbox", { name: "Link do resultado" });
  await expect(link).toHaveValue(/\/partilha\/[0-9a-f]{32}$/, { timeout: 20_000 });
  const semLucro = await link.inputValue();
  await janela.getByText("Tudo", { exact: true }).click();
  await expect(link).not.toHaveValue(semLucro);
  await expect(link).toHaveValue(/\/partilha\/[0-9a-f]{32}$/);
  const comLucro = await link.inputValue();

  const visitante = await (await browser.newContext(opcoes)).newPage();
  await visitante.goto(semLucro);
  await expect(visitante.getByText("O preço deste veículo", { exact: true })).toBeVisible();
  await expect(visitante.getByRole("main")).not.toContainText("Lucro");
  await confirmarScroll(visitante);
  await visitante.goto(comLucro);
  await expect(visitante.getByText("As contas do negócio", { exact: true })).toBeVisible();

  for (const l of await dados<{ id: string }[]>(dono.api.get("/api/conta/partilhas"))) await dados(dono.api.delete(`/api/conta/partilhas/${l.id}`));
  await visitante.goto(comLucro);
  await expect(visitante.getByText("As contas do negócio", { exact: true })).toHaveCount(0);
});
