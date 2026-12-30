import { expect, test, type Page } from "@playwright/test";
import { abrirComo, criarConsulta, criarConta, criarVendedor, dados, lerPdf } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

const NUMERO = /TA-[2-9A-Z]{4}-[2-9A-Z]{4}/;
const endereco = (id: string) => `/comprar/profissional?passo=resultado&consulta=${id}`;
const gerir = async (page: Page, acao: string) => {
  await page.getByRole("button", { name: /^Ações para/ }).click();
  await page.getByRole("menuitem", { name: acao }).click();
  return page.getByRole("dialog");
};
/** Os avisos ocupam o ecrã todo: sem o menu lateral, e com a placa "Voltar". */
const ecraInteiro = async (page: Page) => {
  await expect(page.getByRole("link", { name: "Voltar", exact: true })).toBeVisible();
  await expect(page.locator("#menu-lateral")).toHaveCount(0);
};
const semAcesso = async (page: Page) => {
  await expect(page.getByRole("heading", { name: "Não tem acesso a esta consulta" })).toBeVisible();
  await fechada(page);
};
/** Nenhum preço, e nenhum botão para reativar o que não é seu. */
const fechada = async (page: Page) => {
  await expect(page.getByRole("main")).not.toContainText("€");
  await expect(page.getByRole("button", { name: /Reativar/ })).toHaveCount(0);
  await ecraInteiro(page);
};

test("quem não foi escolhido vê o aviso, e cancelar fecha a consulta a todos até ser reativada", async ({ browser, contextOptions, viewport }) => {
  test.setTimeout(120_000);
  const opcoes = { ...contextOptions, viewport };
  const dono = await criarConta("lojista", "Guida Gere"), [ana, bruno, carla] = await Promise.all(["Ana Gere", "Bruno Gere", "Carla Gere"].map((n) => criarVendedor(dono, n)));
  const consulta = await criarConsulta(ana);
  const [pAna, pBruno, pCarla, pDono, visitante] = await Promise.all([ana, bruno, carla, dono, null].map(async (p) => (await (p ? abrirComo(browser, p, opcoes) : browser.newContext(opcoes))).newPage()));

  await Promise.all([pBruno, pCarla].map(async (p) => { await p.goto(endereco(consulta.id)); await semAcesso(p); await semScrollHorizontal(p); }));
  await visitante.goto(endereco(consulta.id));
  await expect(visitante.getByRole("heading", { name: "Inicie sessão para ver esta consulta" })).toBeVisible();

  // Um link público e um envio ao Bruno, a partir do resultado.
  await pAna.goto(endereco(consulta.id));
  await pAna.getByRole("button", { name: "Partilhar" }).click();
  const partilha = pAna.getByRole("dialog", { name: "Partilhar o resultado" });
  await partilha.getByText("Link público").click();
  const campo = partilha.getByRole("textbox", { name: "Link do resultado" });
  await expect(campo).toHaveValue(/\/partilha\/[0-9a-f]{32}$/, { timeout: 30_000 });
  const link = await campo.inputValue();
  await pAna.goto("/painel/consultas");
  let janela = await gerir(pAna, "Quem pode ver");
  await expect(janela.getByRole("heading", { name: "Links públicos" })).toBeVisible();
  await janela.getByRole("button", { name: "Adicionar pessoas da loja" }).click();
  await janela.getByText("Bruno Gere").click();
  await janela.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(janela.getByRole("button", { name: "Remover o acesso: Bruno Gere" })).toBeVisible({ timeout: 30_000 });
  await semScrollHorizontal(pAna);

  const abrem = async () => {
    await Promise.all([pBruno, pDono].map(async (p) => { await p.goto(endereco(consulta.id)); await expect(p.getByRole("heading", { name: /^Resultado da (compra|venda)$/ })).toBeVisible(); }));
    await visitante.goto(link);
    await expect(visitante.getByText("O preço deste veículo", { exact: true })).toBeVisible();
  };
  await abrem();

  await pAna.keyboard.press("Escape");
  janela = await gerir(pAna, "Cancelar consulta");
  await expect(janela.getByText(/Deixam também de a ver: Bruno Gere, o responsável da loja e quem tiver 1 link\./)).toBeVisible();
  await janela.getByRole("button", { name: "Cancelar consulta" }).click();
  await expect(pAna.getByText(/Consulta cancelada\. Pode reativá-la/)).toBeVisible();
  // Quem a tinha recebido fica a saber que está cancelada, mas só pode sair. Quem nunca teve acesso não fica a saber nada.
  await Promise.all([pBruno, pDono].map(async (p) => {
    await p.goto(endereco(consulta.id));
    await expect(p.getByRole("heading", { name: "Esta consulta está cancelada" })).toBeVisible();
    await expect(p.getByRole("link", { name: "Voltar ao painel" })).toHaveAttribute("href", "/painel");
    await fechada(p);
  }));
  await pCarla.goto(endereco(consulta.id));
  await semAcesso(pCarla);
  await pBruno.getByRole("link", { name: "Voltar ao painel" }).click();
  await expect(pBruno).toHaveURL(/\/painel$/);
  await visitante.goto(link);
  await expect(visitante.getByText("O preço deste veículo", { exact: true })).toHaveCount(0);
  await pAna.goto(endereco(consulta.id));
  await expect(pAna.getByRole("heading", { name: "Esta consulta está cancelada" })).toBeVisible();
  await expect(pAna.getByRole("main")).not.toContainText("€");
  await ecraInteiro(pAna);

  await pAna.getByRole("link", { name: "Voltar", exact: true }).click();
  await expect(pAna).toHaveURL(/\/painel\/consultas$/);
  await expect(pAna.locator("#menu-lateral")).toHaveCount(1);
  await pAna.getByText("Canceladas (1)").click();
  await pAna.getByRole("button", { name: /^Reativar/ }).click();
  await expect(pAna.getByText(/Consulta reativada/)).toBeVisible();
  await abrem();

  // Remover o acesso fecha a consulta e o PDF só ao Bruno.
  const conversa = (await dados<{ id: string; tipo: string }[]>(bruno.api.get("/api/chat/conversas"))).find((c) => c.tipo === "direta")!;
  const [{ anexo }] = await dados<{ anexo: { id: string } }[]>(bruno.api.get(`/api/chat/conversas/${conversa.id}/mensagens`));
  expect((await bruno.api.get(`/api/chat/anexos/${anexo.id}`)).ok()).toBe(true);
  await pAna.getByText("Ativas (1)").click();
  janela = await gerir(pAna, "Quem pode ver");
  await janela.getByRole("button", { name: "Remover o acesso: Bruno Gere" }).click();
  await janela.getByRole("button", { name: "Remover acesso", exact: true }).click();
  await expect(janela.getByText("Bruno Gere")).toHaveCount(0);
  await pBruno.goto(endereco(consulta.id));
  await semAcesso(pBruno);
  expect((await bruno.api.get(`/api/chat/anexos/${anexo.id}`)).ok()).toBe(false);
});

test("o número é o mesmo na lista, no resultado, no PDF e na pesquisa, e o nome encontra-se", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Nuno Número"), consulta = await criarConsulta(dono);
  const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage();
  await page.goto("/painel/consultas");
  const numero = (await page.getByRole("listitem").filter({ hasText: NUMERO }).first().textContent())!.match(NUMERO)![0];

  // Só com o teclado: abrir o menu, renomear com um erro, corrigir, e o foco volta à linha.
  const botao = page.getByRole("button", { name: /^Ações para/ });
  await botao.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Renomear" })).toBeFocused();
  await page.keyboard.press("Enter");
  const campo = page.getByRole("dialog").getByLabel("Nome");
  await campo.fill("x".repeat(61));
  await campo.press("Enter");
  await expect(page.getByText("Use até 60 caracteres.")).toBeVisible();
  await expect(campo).toHaveAttribute("aria-invalid", "true");
  await semScrollHorizontal(page);
  await campo.fill("Veículo do João");
  await campo.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Veículo do João" })).toBeVisible();
  await expect(botao).toBeFocused();

  const procurar = page.getByRole("combobox", { name: "Procurar nas suas consultas" });
  for (const texto of ["joao", numero, numero.replaceAll("-", "").toLowerCase()]) {
    await procurar.fill(texto);
    await expect(page.getByRole("option", { name: /Veículo do João/ })).toBeVisible();
  }
  await page.goto(endereco(consulta.id));
  await expect(page.getByRole("main")).toContainText(numero);
  const [ficheiro] = await Promise.all([page.waitForEvent("download", { timeout: 30_000 }), page.getByRole("button", { name: "Descarregar" }).click()]);
  const { readFile } = await import("node:fs/promises"), pdf = await lerPdf(await readFile(await ficheiro.path()));
  expect(pdf).toContain(numero);
  expect(pdf).not.toContain("João");
});
