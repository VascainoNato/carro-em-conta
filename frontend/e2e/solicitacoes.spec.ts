import { expect, test, type Page } from "@playwright/test";
import { abrirComo, CLIO, criarConta, dados, lerEmail, type Pessoa } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

/** Uma venda com um prazo, já feita. */
const querVender = (p: Pessoa) => dados<{ id: string }>(p.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: { ...CLIO, operacao: "vender" }, contas: null, interesse: { intencao: "negocio", prazo: "1-mes" } } }));

test("o particular autoriza o pedido, o stand é avisado sem o contacto nem o apelido, e o pedido pausa-se e encerra-se", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Zé Norte"), ana = await criarConta("particular", "Ana Pedido"), { id } = await querVender(ana);
  const page = await (await abrirComo(browser, ana, opcoes)).newPage(); await page.goto(`/vender/particular?passo=resultado&consulta=${id}`);
  await page.getByRole("button", { name: "Pedir propostas a stands" }).click();
  const janela = page.getByRole("dialog", { name: "Pedir propostas a stands" }), enviar = janela.getByRole("button", { name: "Enviar o pedido" }); await expect(janela.getByText(/^Chega hoje a \d+ stands?\.$/)).toBeVisible(); await expect(janela.getByText(ana.email)).toBeVisible();
  await expect(enviar).toBeDisabled(); await semScrollHorizontal(page); await janela.getByRole("checkbox", { name: /^Autorizo/ }).check(); await enviar.click();
  await page.getByRole("link", { name: "Ver a solicitação" }).click(); await expect(page.getByRole("heading", { name: "Solicitações", level: 1 })).toBeVisible(); await expect(page.getByText(/^Chegou a \d+ stands?$/)).toBeVisible(); await semScrollHorizontal(page);

  const { texto } = await lerEmail(dono.email, /Pedido de cliente/); expect(texto).toContain("Porto"); expect(texto).not.toContain(ana.email); expect(texto).not.toContain("Ana Pedido");
  const dele = await (await abrirComo(browser, dono, opcoes)).newPage(); await dele.goto("/painel"); await dele.getByRole("button", { name: /Notificações/ }).click();
  await expect(dele.getByRole("link", { name: "Solicitação nova" }).first()).toBeVisible(); await expect(dele.getByText(ana.email)).toHaveCount(0);

  const acao = async (nome: string) => { await page.getByRole("button", { name: /^Ações para a solicitação/ }).click(); await page.getByRole("menuitem", { name: nome }).click(); };
  await acao("Pausar"); await expect(page.getByText(/^Solicitação pausada/)).toBeVisible(); await acao("Retomar"); await expect(page.getByText("Solicitação retomada.")).toBeVisible();
  await acao("Encerrar"); await page.getByRole("dialog").getByRole("button", { name: "Encerrar" }).click(); await expect(page.getByText("Solicitação encerrada.")).toBeVisible();
});

test("quem escolhe nunca deixa de ver a opção, e a loja tem a dos emails", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Rita Loja"), rui = await criarConta("particular", "Rui Privado"), opcoes = { ...contextOptions, viewport }, { id } = await querVender(rui);
  const page = await (await abrirComo(browser, rui, opcoes)).newPage(); await page.goto("/painel/conta"); await page.getByText("Preferências", { exact: true }).click();
  await page.getByText("Nunca", { exact: true }).click(); await expect(page.getByText("Preferência guardada.")).toBeVisible(); await semScrollHorizontal(page);
  await page.goto(`/vender/particular?passo=resultado&consulta=${id}`); await expect(page.getByRole("button", { name: "Guardar na garagem" })).toBeVisible(); await expect(page.getByRole("button", { name: "Pedir propostas a stands" })).toHaveCount(0);
  expect((await rui.api.post("/api/solicitacoes", { data: { consulta: id, zonas: null, confirmo: true } })).status()).toBe(403);
  const dela = await (await abrirComo(browser, dono, opcoes)).newPage(); await dela.goto("/painel/conta#preferencias"); await expect(dela.getByText("Emails de pedidos de clientes")).toBeVisible(); await expect(dela.getByText("Pedir propostas a stands")).toHaveCount(0);
});

test("a loja vê o pedido no mapa e na lista, escolhe não atender e muda os distritos", async ({ browser, contextOptions, viewport }, info) => {
  // Cada tamanho de ecrã corre ao mesmo tempo que o outro, e uma loja vê os pedidos de todos: cada um fica com o seu concelho.
  const [codigo, onde] = info.project.name === "computador" ? ["0213", "Serpa"] : ["0212", "Ourique"];
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Mia Mapa"), rui = await criarConta("particular", "Rui Mapa", codigo), { id } = await querVender(rui);
  await dados(rui.api.post("/api/solicitacoes", { data: { consulta: id, zonas: ["Beja"], confirmo: true } }));
  const page = await (await abrirComo(browser, dono, opcoes)).newPage();
  // Uma ligação lenta: o concelho é escolhido antes de o mapa abrir, e o mapa tem de lá chegar na mesma.
  await page.route("**/mapa/concelhos.json", async (r) => { await new Promise((f) => setTimeout(f, 3000)); await r.continue(); });
  await page.goto("/painel/mercado"); await page.getByText("Solicitações", { exact: true }).click(); await expect(page.getByRole("heading", { name: "Solicitações", level: 1 })).toBeVisible(); await semScrollHorizontal(page);
  await page.getByRole("button", { name: /^Distritos que atendo/ }).click(); const distritos = page.getByRole("dialog", { name: "Distritos que atendo" }); await distritos.getByRole("checkbox", { name: "Beja" }).check(); await semScrollHorizontal(page); await distritos.getByRole("button", { name: "Guardar" }).click(); await expect(page.getByText("Distritos guardados.")).toBeVisible();
  await page.getByLabel("Ir para um concelho ou distrito").fill(onde.toLowerCase()); await page.getByRole("option", { name: `${onde} (Beja)` }).click(); const mapa = page.getByRole("group", { name: "Mapa dos pedidos" }); await expect(mapa.getByRole("region", { name: "Zona escolhida" }).getByRole("heading", { name: onde })).toBeVisible();
  // O outro tamanho de ecrã tem um pedido no mesmo distrito: abre-se o deste concelho.
  const cartao = mapa.getByRole("region", { name: "Pedido escolhido" }), pins = mapa.getByRole("button", { name: /^Pedido: Renault/ });
  await expect(async () => { const n = await pins.count(); for (let i = 0; i < n; i++) { await pins.nth(i).click({ timeout: 2000 }).catch(() => {}); if (await cartao.getByText(new RegExp(` · ${onde}`)).isVisible()) return; } throw new Error(`Não há um pin de ${onde}.`); }).toPass({ timeout: 20_000 });
  await cartao.getByRole("button", { name: "Ver o pedido" }).click();
  const janela = page.getByRole("dialog", { name: /Clio de 2018/ }); await expect(janela.getByText(`Rui · Quer vender · ${onde}, Beja`)).toBeVisible(); await expect(page.getByText(rui.email)).toHaveCount(0); await semScrollHorizontal(page);
  await janela.getByRole("button", { name: "Não atender" }).click(); await expect(page.getByText(/^Pedido retirado da lista/)).toBeVisible(); await page.getByRole("button", { name: "Desfazer" }).click();
  // Em lista vê-se o mesmo, e as antigas só aparecem quando se pedem.
  await page.getByRole("button", { name: "Ver em lista" }).click(); const lista = page.getByRole("region", { name: `Pedidos: ${onde}` }); await expect(lista.getByRole("listitem").first()).toBeVisible(); await semScrollHorizontal(page);
  await page.getByRole("button", { name: "Filtros avançados" }).click(); await page.getByText("Não atendidas", { exact: true }).click(); await page.getByRole("button", { name: "Aplicar filtros" }).click(); await expect(page).toHaveURL(/ignorada/); await expect(page.getByText(/^Situação: .*Não atendidas/)).toBeVisible(); await semScrollHorizontal(page); if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/l-filtros-${info.project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "Ver no mapa" }).click(); await expect(mapa).toBeVisible();
});

test("com todos os modelos, o particular diz o que quer, pede, e o stand avalia o modelo que escolher", async ({ browser, contextOptions, viewport }, info) => {
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Duda Ajuda"), ana = await criarConta("particular", "Ana Indecisa");
  const foto = async (page: Page, nome: string) => { if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${nome}-${info.project.name}.png` }); };
  const { id } = await dados<{ id: string }>(ana.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: { ...CLIO, operacao: "comprar", modelo: null }, contas: null } }));
  const page = await (await abrirComo(browser, ana, opcoes)).newPage(); await page.goto(`/comprar/particular?passo=resultado&consulta=${id}`);
  await page.getByRole("button", { name: "Pedir propostas a stands" }).click(); const janela = page.getByRole("dialog", { name: "Pedir propostas a stands" });
  await expect(janela.getByText("Falta dizer o que pretende e quando.")).toBeVisible(); await foto(page, "p-intencao"); await janela.getByLabel("O que pretende?").selectOption("negocio"); await janela.getByLabel("Quando?").selectOption("1-mes");
  await expect(janela.getByText(/^O modelo está por escolher/)).toBeVisible(); await expect(janela.getByText(/^Chega hoje a/)).toBeVisible();
  // No computador, a janela cabe inteira, com os botões à vista.
  if (info.project.name === "computador") expect(await janela.evaluate((j) => { const d = j.firstElementChild!; return d.scrollHeight - d.clientHeight; })).toBeLessThanOrEqual(1);
  await semScrollHorizontal(page); await foto(page, "p-janela"); await janela.getByRole("checkbox", { name: /^Autorizo/ }).check(); await janela.getByRole("button", { name: "Enviar o pedido" }).click();
  await expect(page.getByText("Pedido enviado.")).toBeInViewport(); await expect(page.getByRole("button", { name: "Pedir propostas a stands" })).toHaveCount(0); await semScrollHorizontal(page); await foto(page, "p-enviado");

  const pedido = (await dados<{ id: string }[]>(ana.api.get("/api/solicitacoes")))[0].id, eu = await dados<{ id: string }>(dono.api.get("/api/conta"));
  await dados(dono.api.post(`/api/loja/solicitacoes/${pedido}/aceitar`, { data: { responsavel: eu.id } }));
  const dele = await (await abrirComo(browser, dono, opcoes)).newPage(); await dele.goto(`/painel/quadro?pedido=${pedido}`); await expect(dele.getByText(/O cliente ainda não escolheu o modelo/)).toBeVisible(); await foto(dele, "p-stand");
  await dele.getByRole("link", { name: "Fazer simulação" }).click(); await expect(dele.getByLabel("Marca", { exact: true })).toBeDisabled(); await expect(dele.getByLabel("Modelo", { exact: true })).toBeEnabled();
});
