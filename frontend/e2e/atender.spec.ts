import { expect, test } from "@playwright/test";
import { abrirComo, agirNoProcesso, CLIO, criarConta, criarVendedor, dados, lerEmail } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

test("do pedido à proposta: o stand aceita, o vendedor simula, responde e propõe, e o particular acompanha", async ({ browser, contextOptions, viewport }, info) => {
  const codigo = info.project.name === "computador" ? "0402" : "0407", opcoes = { ...contextOptions, viewport };
  test.setTimeout(120_000); const dono = await criarConta("lojista", "Zeca Dono"), vera = await criarVendedor(dono, "Vera Venda"), ana = await criarConta("particular", "Ana Cliente", codigo);
  await dados(dono.api.put("/api/loja/solicitacoes/distritos", { data: { zonas: ["Bragança"] } }));
  const { id } = await dados<{ id: string }>(ana.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: { ...CLIO, operacao: "vender" }, contas: null, interesse: { intencao: "negocio", prazo: "imediato" } } }));
  const pedido = await dados<{ id: string }>(ana.api.post("/api/solicitacoes", { data: { consulta: id, zonas: ["Bragança"], confirmo: true } }));

  const page = await (await abrirComo(browser, dono, opcoes)).newPage(); await page.goto(`/painel/mercado?ver=solicitacoes&pedido=${pedido.id}`);
  const janela = page.getByRole("dialog", { name: /Clio de 2018/ }); await expect(janela.getByText(/aparecem depois de aceitar/)).toBeVisible(); await expect(page.getByText(ana.email)).toHaveCount(0);
  await janela.getByLabel("Quem trata do pedido").selectOption({ label: "Vera Venda" }); await semScrollHorizontal(page); await janela.getByRole("button", { name: "Aceitar", exact: true }).click();
  const aceite = page.getByRole("dialog", { name: "Pedido aceite" }); await expect(aceite.getByText(ana.email)).toBeVisible(); await expect(aceite.getByRole("link", { name: "Fazer simulação" })).toHaveCount(0); await aceite.getByRole("button", { name: "Fechar", exact: true }).last().click();
  await page.getByRole("button", { name: "Ver em lista" }).click(); await expect(page.locator("section[aria-labelledby=pedidos-lista] li").filter({ hasText: "Vera Venda" }).first()).toBeVisible();
  expect((await lerEmail(ana.email, /recebeu o seu pedido/)).texto).not.toContain("Vera"); expect((await lerEmail(vera.email, /Pedido de cliente para tratar/)).texto).not.toContain(ana.email);

  const dela = await (await abrirComo(browser, vera, opcoes)).newPage(); await dela.goto("/painel/quadro"); await expect(dela.getByRole("heading", { name: "Pedidos de clientes por simular (1)" })).toBeVisible(); await semScrollHorizontal(dela);
  await dela.getByRole("button", { name: /Clio de 2018/ }).click(); await dela.getByRole("dialog").getByRole("link", { name: "Fazer simulação" }).click();
  await expect(dela.getByText("Pedido de Ana Cliente")).toBeVisible(); await expect(dela.getByLabel("Marca")).toBeDisabled(); await dela.getByRole("button", { name: "Continuar" }).click();
  await expect(dela.getByText("Pedido de Ana Cliente")).toBeVisible(); await dela.getByLabel("Quanto quer ganhar", { exact: true }).fill("10"); await dela.getByRole("button", { name: /^(Calcular|Ver)/ }).last().click();
  const pergunta = dela.getByRole("region", { name: "Quer responder com esta consulta?" }); await expect(pergunta).toBeVisible(); await expect(dela.getByRole("region", { name: "Percurso na loja" })).toHaveCount(0); await semScrollHorizontal(dela); if (process.env.FOTOS) await dela.screenshot({ path: `${process.env.FOTOS}/a-pergunta-${info.project.name}.png` });
  const minhas = async () => (await dados<{ respostas: { fase: string; proposta: object | null }[] }[]>(ana.api.get("/api/solicitacoes")))[0].respostas[0];
  // Enquanto é uma simulação, o cliente não sabe de nada.
  expect((await minhas()).fase).toBe("aceite"); await pergunta.getByRole("button", { name: "Agora não" }).click(); await dela.getByRole("link", { name: "Abrir o pedido" }).click(); await dela.getByRole("dialog").getByRole("link", { name: /Abrir a simulação/ }).click(); expect((await minhas()).fase).toBe("aceite");
  await pergunta.getByRole("button", { name: "Usar esta consulta" }).click(); await expect(dela.getByRole("region", { name: "Percurso na loja" })).toBeVisible(); await expect(pergunta).toHaveCount(0);
  await expect.poll(async () => (await minhas()).fase).toBe("avaliar");

  await dela.getByRole("button", { name: "Mudar estado" }).click(); await dela.getByRole("dialog").getByRole("button", { name: /Pedir avaliação do gerente/ }).click();
  await dela.getByRole("dialog", { name: "Pedir avaliação do gerente" }).getByRole("button", { name: "Pedir avaliação" }).click(); await expect.poll(async () => (await minhas()).fase).toBe("preparar");
  const [cartao] = await dados<{ consulta: { id: string }; pedido: string }[]>(dono.api.get("/api/processos?coluna=avaliacao")); expect(cartao.pedido).toBe(pedido.id);
  await agirNoProcesso(dono, cartao.consulta.id, { acao: "aprovar", valor: 9000 });
  await dela.goto(`/comprar/profissional?passo=resultado&consulta=${cartao.consulta.id}`); await dela.getByRole("button", { name: "Enviar proposta" }).first().click();
  const proposta = dela.getByRole("dialog"); await expect(proposta.getByLabel("Nome do cliente")).toHaveValue("Ana Cliente"); await expect(proposta.getByLabel(/^Email do cliente/)).toHaveValue(ana.email); await expect(proposta.getByLabel("Mensagem (opcional)")).toHaveValue(/^Olá, Ana!/);
  await proposta.getByText("Intervalo", { exact: true }).click(); await proposta.getByLabel("De", { exact: true }).fill("8000"); await proposta.getByLabel("Até", { exact: true }).fill("8500"); await expect(proposta.getByText(/% deste preço/)).toHaveCount(2); await semScrollHorizontal(dela);
  if (process.env.FOTOS) await dela.screenshot({ path: `${process.env.FOTOS}/r-janela-${info.project.name}.png` });
  await proposta.getByRole("button", { name: /^(Criar|Enviar)/ }).click();
  await expect.poll(async () => (await minhas()).fase).toBe("proposta"); await dela.goto("/painel/quadro"); if (info.project.name !== "computador") await dela.getByRole("combobox", { name: "Coluna", exact: true }).selectOption("proposta"); await expect(dela.getByText("Pedido de cliente", { exact: true })).toBeVisible();

  const minha = await (await abrirComo(browser, ana, opcoes)).newPage(); await minha.goto(`/painel/mercado?ver=solicitacoes&pedido=${pedido.id}`); const stands = minha.getByRole("list", { name: "Stands que responderam" });
  await expect(stands.getByText("Enviou uma proposta")).toBeVisible(); await expect(minha.getByText(/9\D?000/)).toHaveCount(0); await expect(minha.getByText("Vera Venda")).toHaveCount(0); await semScrollHorizontal(minha);
  await minha.getByRole("button", { name: /Notificações/ }).click(); await expect(minha.getByRole("link", { name: /Tem uma proposta/ })).toHaveAttribute("href", `/painel/consultas?aba=pedidos&pedido=${pedido.id}`); await minha.keyboard.press("Escape"); await stands.getByRole("link", { name: "Ver a proposta" }).click(); await expect(minha.getByText(/8\D?000.+ a 8\D?500/).first()).toBeVisible();
});

test("a loja simula antes de aceitar: o cliente só sabe quando ela decide responder", async ({ browser, contextOptions, viewport }, info) => {
  const codigo = info.project.name === "computador" ? "0507" : "0502", opcoes = { ...contextOptions, viewport }; test.setTimeout(90_000);
  const [dono, ana] = await Promise.all([criarConta("lojista", "Rute Dona"), criarConta("particular", "Ana Simples", codigo)]); await dados(dono.api.put("/api/loja/solicitacoes/distritos", { data: { zonas: ["Castelo Branco"] } }));
  const { id } = await dados<{ id: string }>(ana.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: { ...CLIO, operacao: "vender" }, contas: null, interesse: { intencao: "negocio", prazo: "imediato" } } }));
  const pedido = await dados<{ id: string }>(ana.api.post("/api/solicitacoes", { data: { consulta: id, zonas: ["Castelo Branco"], confirmo: true } })), respostas = async () => (await dados<{ respostas: { fase: string }[] }[]>(ana.api.get("/api/solicitacoes")))[0].respostas;
  const page = await (await abrirComo(browser, dono, opcoes)).newPage(); await page.goto(`/painel/mercado?ver=solicitacoes&pedido=${pedido.id}`); const janela = page.getByRole("dialog", { name: /Clio de 2018/ });
  await expect(janela.getByText(/^Ana · Quer vender/)).toBeVisible(); await expect(page.getByText("Simples")).toHaveCount(0); if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/a-janela-${info.project.name}.png` }); await janela.getByRole("link", { name: "Simular primeiro" }).click();
  await expect(page.getByText("Pedido de Ana, de")).toBeVisible(); await page.getByRole("button", { name: "Continuar" }).click(); await page.getByLabel("Quanto quer ganhar", { exact: true }).fill("10"); await page.getByRole("button", { name: /^(Calcular|Ver)/ }).last().click();
  const pergunta = page.getByRole("region", { name: "Quer responder com esta consulta?" }); await expect(pergunta.getByText(/a sua loja aceita o pedido/)).toBeVisible(); expect(await respostas()).toEqual([]); await expect(page.getByText(ana.email)).toHaveCount(0);
  await pergunta.getByRole("button", { name: "Usar esta consulta" }).click(); await expect(page.getByRole("region", { name: "Percurso na loja" })).toBeVisible(); await expect.poll(async () => (await respostas()).map((r) => r.fase)).toEqual(["avaliar"]);
});

test("o cliente quer comprar: a simulação abre com o veículo do pedido, mesmo que se mexa num campo antes de ele chegar", async ({ browser, contextOptions, viewport }, info) => {
  const codigo = info.project.name === "computador" ? "0502" : "0507"; test.setTimeout(90_000);
  const [dono, rui] = await Promise.all([criarConta("lojista", "Rosa Dona"), criarConta("particular", "Rui Compra", codigo)]); await dados(dono.api.put("/api/loja/solicitacoes/distritos", { data: { zonas: ["Castelo Branco"] } }));
  const { id } = await dados<{ id: string }>(rui.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: CLIO, contas: null, interesse: { intencao: "negocio", prazo: "imediato" } } }));
  const pedido = await dados<{ id: string }>(rui.api.post("/api/solicitacoes", { data: { consulta: id, zonas: ["Castelo Branco"], confirmo: true } }));
  const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage(), marca = page.getByLabel("Marca", { exact: true }), ano = page.getByLabel("Ano", { exact: true }), km = page.getByLabel("Quilómetros (opcional)", { exact: true });
  const preenchido = async () => { await expect(page.getByText("Pedido de Rui, de")).toBeVisible(); await expect(marca).toHaveValue("Renault"); await expect(marca).toBeDisabled(); await expect(ano).toHaveValue("2018"); };
  // A página já foi usada para outro veículo, e o Next guarda-a escondida.
  await page.goto("/vender/profissional"); await marca.selectOption("Renault"); await ano.fill("2015"); await page.getByRole("link", { name: "Voltar", exact: true }).click(); await expect(page).toHaveURL(/\/painel$/);
  await page.goto(`/painel/mercado?ver=solicitacoes&pedido=${pedido.id}`); await page.getByRole("dialog", { name: /Clio de 2018/ }).getByRole("link", { name: "Simular primeiro" }).click(); await expect(page).toHaveURL(/\/vender\/profissional\?pedido=/); await preenchido(); await expect(km).toHaveValue("90.000");
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/a-compra-${info.project.name}.png` });
  // O pedido demora a chegar.
  let soltar = () => {}; const espera = new Promise<void>((r) => { soltar = r; }); await page.route((u) => u.pathname.endsWith(`/${pedido.id}`) && u.pathname.startsWith("/api/"), async (r) => { await espera; await r.continue(); });
  await page.reload(); await expect(page.getByRole("button", { name: "A carregar…" })).toBeDisabled(); await km.fill("80000"); soltar(); await preenchido(); await expect(km).toHaveValue("80.000");
  await page.getByRole("button", { name: "Continuar" }).click(); await page.getByLabel("Quanto quer ganhar", { exact: true }).fill("10"); await page.getByRole("button", { name: /^(Calcular|Ver)/ }).last().click();
  await expect(page.getByRole("region", { name: "Quer responder com esta consulta?" })).toBeVisible();
});
