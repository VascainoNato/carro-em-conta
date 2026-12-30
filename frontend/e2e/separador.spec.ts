import { expect, test } from "@playwright/test";
import { abrirComo, CLIO, criarConta, dados } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

test("o painel do particular mostra os pedidos, que abrem num separador das consultas", async ({ browser, contextOptions, viewport }, info) => {
  const ana = await criarConta("particular", "Ana Painel", info.project.name === "computador" ? "1201" : "1202"), page = await (await abrirComo(browser, ana, { ...contextOptions, viewport })).newPage();
  const foto = (nome: string) => process.env.FOTOS ? page.screenshot({ path: `${process.env.FOTOS}/${nome}-${info.project.name}.png`, fullPage: true }) : null;
  await page.goto("/painel"); await expect(page.getByText("Ainda não pediu propostas")).toBeVisible(); await expect(page.getByText("Ainda não consultou nenhum veículo")).toBeVisible();
  await expect(page.locator("main").getByText("Vou comprar", { exact: true })).toHaveCount(1); await semScrollHorizontal(page); await foto("s-vazio");
  // Sem nada ainda, as duas vistas já mostram como vão ficar, e não se volta a perguntar se é para comprar ou vender.
  await page.goto("/painel/consultas"); await expect(page.getByRole("heading", { name: "Ainda não consultou nenhum veículo" })).toBeVisible(); await expect(page.getByText("Vou comprar", { exact: true })).toHaveCount(0); await semScrollHorizontal(page); await foto("s-consultas-vazio");
  await page.getByRole("button", { name: "Nova consulta" }).click(); await expect(page.getByRole("menuitem")).toHaveText(["Comprar", "Vender", "Comparar", "Calculadora"]); await page.keyboard.press("Escape");
  await page.goto("/painel/consultas?aba=pedidos"); await expect(page.getByRole("heading", { name: "Ainda não pediu propostas" })).toBeVisible(); await expect(page.getByRole("heading", { level: 2, includeHidden: true, name: /Em conversa/ })).toHaveCount(1); await semScrollHorizontal(page); await foto("s-pedidos-vazio"); await page.goto("/painel");

  const { id } = await dados<{ id: string }>(ana.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: { ...CLIO, operacao: "vender" }, contas: null, interesse: { intencao: "negocio", prazo: "imediato" } } }));
  await dados(ana.api.post("/api/solicitacoes", { data: { consulta: id, zonas: ["Bragança"], confirmo: true } }));
  await page.reload(); const seccao = page.getByRole("region", { name: "Pedidos a stands" }); await expect(seccao.getByRole("listitem")).toHaveCount(1); await semScrollHorizontal(page); await foto("s-painel");
  await seccao.getByRole("link", { name: /Renault Clio/ }).click(); await expect(page).toHaveURL(/\/painel\/consultas\?aba=pedidos&pedido=/);
  await expect(page.getByRole("heading", { level: 1, name: "Os meus pedidos" })).toBeVisible(); await expect(page.getByRole("heading", { level: 3, name: /Renault Clio/ })).toBeVisible(); await semScrollHorizontal(page); await foto("s-pedidos");

  // Trocar de separador muda o endereço e a lista volta a deslizar com a página.
  await page.getByText("Consultas", { exact: true }).and(page.locator("main *")).first().click(); await expect(page).toHaveURL(/\/painel\/consultas$/);
  await expect(page.getByRole("heading", { level: 1, name: "Consultas" })).toBeVisible(); await expect(page.getByRole("link", { name: /Ver o resultado/ })).toHaveCount(1); await semScrollHorizontal(page); await foto("s-consultas");
});

test("a garagem é uma lista, com as ações de cada veículo nos três pontos", async ({ browser, contextOptions, viewport }, info) => {
  const ana = await criarConta("particular", "Ana Lista"), page = await (await abrirComo(browser, ana, { ...contextOptions, viewport })).newPage();
  await Promise.all(["O do trabalho", "O da família com um nome bastante comprido", "O velho"].map((nome) => dados(ana.api.post("/api/garagem", { data: { marca: "Renault", modelo: "clio", ano: 2018, km: 90_000, nome } }))));
  await page.goto("/painel/garagem"); const linhas = page.getByRole("table", { name: "Veículos da garagem" }).locator("tbody tr"); await expect(linhas).toHaveCount(3); await semScrollHorizontal(page);
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/s-garagem-${info.project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "Ações para O velho" }).click(); await page.getByRole("menuitem", { name: "Remover da garagem" }).click();
  await page.getByRole("dialog", { name: "Remover da garagem?" }).getByRole("button", { name: "Remover", exact: true }).click(); await expect(linhas).toHaveCount(2);
  await linhas.filter({ hasText: "O do trabalho" }).getByText("Renault Clio").click(); await expect(page.getByRole("dialog", { name: "O do trabalho" })).toBeVisible();
});
