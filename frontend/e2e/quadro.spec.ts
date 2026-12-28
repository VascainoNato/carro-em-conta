import { expect, test, type Locator, type Page } from "@playwright/test";
import { abrirComo, agirNoProcesso, criarConsulta, criarConta, criarGerente, criarVendedor, dados, lerEmail, type Pessoa } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

type Detalhe = { processo: { versao: number; estado: string }; consulta: { numero: string; valor: number } };
const detalhe = (p: Pessoa, id: string) => dados<Detalhe>(p.api.get(`/api/processos/${id}`));
const coluna = (page: Page, nome: string) => page.getByRole("region", { name: new RegExp(`^${nome}`) });
/** No telemóvel só se vê uma coluna de cada vez. */
async function verColuna(page: Page, id: string, nome: string) {
  await expect(page.getByRole("heading", { name: "Quadro", level: 1 })).toBeVisible();
  const escolha = page.getByLabel("Coluna", { exact: true });
  // O quadro demora a chegar: sem esperar, no telemóvel julgava-se que não havia lista.
  await expect(escolha.or(coluna(page, nome)).filter({ visible: true }).first()).toBeVisible();
  if (await escolha.isVisible()) await escolha.selectOption(id);
  await expect(coluna(page, nome)).toBeVisible();
  return coluna(page, nome);
}
/** Como uma pessoa faz: pega, começa a andar e só depois chega à coluna. */
async function arrastar(page: Page, cartao: Locator, para: string) {
  await cartao.hover(); await page.mouse.down(); const { x, y } = (await cartao.boundingBox())!;
  await page.mouse.move(x + 60, y + 60, { steps: 4 });
  await coluna(page, para).hover(); await coluna(page, para).hover(); await page.mouse.up();
}
const mover = async (page: Page, numero: string, para: string) => { await page.getByRole("button", { name: new RegExp(`^Ações para .*${numero}`) }).click(); await page.getByRole("menuitem", { name: para }).click(); };

test("da consulta ao negócio: o vendedor pede, o gerente corrige, a proposta fecha", async ({ browser, contextOptions, viewport }) => {
  test.setTimeout(120_000);
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Olga Quadro"), vendedor = await criarVendedor(dono, "Vasco Vende"), gerente = await criarGerente(dono, "Graça Gere");
  const { id, valor } = await criarConsulta(vendedor), { consulta: { numero } } = await detalhe(vendedor, id);

  // O vendedor pede a avaliação no próprio resultado.
  const dele = await (await abrirComo(browser, vendedor, opcoes)).newPage();
  await dele.goto(`/comprar/profissional?passo=resultado&consulta=${id}`);
  const painel = dele.getByRole("region", { name: "Percurso na loja" });
  await painel.getByRole("button", { name: "Mudar estado" }).click(); await dele.getByRole("dialog").getByRole("button", { name: /Pedir avaliação do gerente/ }).click();
  const pedir = dele.getByRole("dialog", { name: "Pedir avaliação do gerente" });
  await pedir.getByLabel("Mensagem (opcional)").fill("O cliente decide hoje.");
  await pedir.getByRole("button", { name: "Pedir avaliação" }).click();
  await expect(painel.getByText("Em avaliação", { exact: true })).toBeVisible();
  await semScrollHorizontal(dele);
  expect((await lerEmail(gerente.email, /avalia/i)).texto).toContain("O cliente decide hoje.");

  // O gerente vê-a no quadro, sobe o lucro e aprova. O original fica.
  const dela = await (await abrirComo(browser, gerente, opcoes)).newPage();
  await dela.goto("/painel/quadro");
  const avaliacao = await verColuna(dela, "avaliacao", "Em avaliação");
  await expect(avaliacao.getByText(numero)).toBeVisible();
  await expect(avaliacao.getByText("Vasco Vende")).toBeVisible();
  await semScrollHorizontal(dela);
  await mover(dela, numero, "Aprovar");
  const aprovar = dela.getByRole("dialog", { name: "Aprovar" });
  await aprovar.getByText("Corrigir as contas").click();
  await aprovar.getByLabel(/Quanto quer ganhar/).first().fill("2000");
  await expect(aprovar.getByText(/antes:/)).toBeVisible();
  await expect(aprovar.getByText("A calcular…")).toHaveCount(0);
  await aprovar.getByRole("button", { name: "Aprovar" }).click();
  await expect(dela.getByText("Consulta aprovada. Quem a fez recebe um aviso.")).toBeVisible();
  const aprovada = await detalhe(gerente, id);
  expect(aprovada.consulta.valor).toBeLessThan(valor);

  // O vendedor vê o antes e o depois, passa a proposta e fecha o negócio.
  await dele.reload();
  await expect(painel.getByText("Aprovada", { exact: true }).first()).toBeVisible();
  await expect(painel.getByText(/na consulta:/)).toBeVisible();
  await painel.getByText(/^Histórico/).click();
  await expect(painel.getByText(/Lucro pretendido/)).toBeVisible();
  await painel.getByRole("button", { name: /Mudar estado|Passar a proposta/ }).click();
  const seguir = dele.getByRole("dialog", { name: "Para onde segue?" }); await expect(dele.getByRole("dialog")).toBeVisible(); if (await seguir.isVisible()) await seguir.getByRole("button", { name: /Passar a proposta/ }).click();
  await dele.getByRole("dialog", { name: "Passar a proposta" }).getByRole("button", { name: "Passar a proposta" }).click();
  await expect(painel.getByText("Proposta ao cliente", { exact: true })).toBeVisible();
  await painel.getByRole("button", { name: "Negócio feito" }).click();
  const fechar = dele.getByRole("dialog", { name: "Negócio feito" });
  await fechar.getByRole("button", { name: "Guardar" }).click();
  await expect(fechar.locator("[aria-invalid=true]")).toHaveCount(1);
  await fechar.getByLabel("Preço por que comprou").fill("7500");
  await fechar.getByRole("button", { name: "Guardar" }).click();
  await expect(painel.getByText(/Negócio feito: 7.?500/).first()).toBeVisible();
  expect((await detalhe(dono, id)).processo.estado).toBe("feito");
});

test("arrastar um cartão, e mudá-lo pelo menu", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Aldo Arrasta"), vendedor = await criarVendedor(dono, "Vera Move");
  const { id } = await criarConsulta(vendedor), { consulta: { numero } } = await detalhe(vendedor, id);
  const page = await (await abrirComo(browser, vendedor, opcoes)).newPage();
  await page.goto("/painel/quadro");
  const consultas = await verColuna(page, "consultas", "Consultas");
  await expect(consultas.getByText(numero)).toBeVisible();
  if (viewport!.width >= 1024) {
    // O vendedor não aprova: largar em Aprovadas não faz nada.
    await arrastar(page, consultas.getByRole("listitem"), "Aprovadas");
    await expect(consultas.getByText(numero)).toBeVisible();
    await arrastar(page, consultas.getByRole("listitem"), "Proposta ao cliente");
  } else { await mover(page, numero, "Passar a proposta"); await page.getByRole("dialog", { name: "Passar a proposta" }).getByRole("button", { name: "Passar a proposta" }).click(); }
  const proposta = await verColuna(page, "proposta", "Proposta ao cliente");
  await expect(proposta.getByText(numero)).toBeVisible();
  await expect(proposta.getByText("Sem avaliação do gerente")).toBeVisible();
  await mover(page, numero, "Negócio perdido");
  const perder = page.getByRole("dialog", { name: "Negócio perdido" });
  await perder.getByRole("button", { name: "Guardar" }).click();
  await expect(perder.getByRole("alert").or(perder.locator("[aria-invalid=true]")).first()).toBeVisible();
  await perder.getByLabel("Motivo").selectOption("sem-resposta");
  await perder.getByRole("button", { name: "Guardar" }).click();
  await expect((await verColuna(page, "concluidas", "Concluídas")).getByText("Perdido: Sem resposta do cliente")).toBeVisible();
});

test("cada um vê o que é seu, e o limite de compra avisa", async ({ browser, contextOptions, viewport }) => {
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Lia Limita"), vendedor = await criarVendedor(dono, "Vítor Compra"), outro = await criarConta("lojista", "Outra Loja");
  const { id } = await criarConsulta(vendedor), { id: doDono } = await criarConsulta(dono);
  expect((await vendedor.api.get(`/api/processos/${doDono}`)).status()).toBe(404);
  expect((await outro.api.get(`/api/processos/${id}`)).status()).toBe(404);
  // Quem não decide não aprova, nem pela API.
  expect((await vendedor.api.post(`/api/processos/${id}/acoes`, { data: { versao: 0, acao: "aprovar" } })).status()).toBe(403);
  await agirNoProcesso(vendedor, id, { acao: "pedir" });
  expect((await dono.api.post(`/api/processos/${id}/acoes`, { data: { versao: 0, acao: "aprovar" } })).status()).toBe(409);

  const page = await (await abrirComo(browser, dono, opcoes)).newPage();
  await page.goto("/painel/colaboradores");
  await page.getByRole("button", { name: "Ações para Vítor Compra" }).click();
  await page.getByRole("menuitem", { name: "Limite de compra" }).click();
  const janela = page.getByRole("dialog", { name: "Limite de compra" });
  await janela.getByLabel("Até quanto pode comprar").fill("1000");
  await janela.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText(/Limite de compra: 1.?000/)).toBeVisible();
  await page.goto("/painel/quadro");
  await expect((await verColuna(page, "avaliacao", "Em avaliação")).getByText(/Limite do vendedor: 1.?000/)).toBeVisible();
});

test("o lojista muda as colunas, e a equipa vê logo; o quadro desliza pelo fundo", async ({ browser, contextOptions, viewport }) => {
  test.setTimeout(90_000);
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Célia Coluna"), vendedor = await criarVendedor(dono, "Nuno Oficina"), gerente = await criarGerente(dono, "Gonçalo Gere");
  const { id } = await criarConsulta(vendedor), { consulta: { numero } } = await detalhe(vendedor, id);
  const dele = await (await abrirComo(browser, vendedor, opcoes)).newPage(), dela = await (await abrirComo(browser, dono, opcoes)).newPage();
  await dele.goto("/painel/quadro"); await verColuna(dele, "consultas", "Consultas");
  await expect(dele.getByRole("button", { name: "Personalizar colunas" })).toHaveCount(0);
  expect((await gerente.api.put("/api/loja/quadro", { data: { versao: 0, colunas: [{ id: "consultas", nome: "A" }, { id: "concluidas", nome: "B" }] } })).status()).toBe(403);

  await dela.goto("/painel/quadro");
  await dela.getByRole("button", { name: "Personalizar colunas" }).click();
  const janela = dela.getByRole("dialog", { name: "Personalizar colunas" });
  await janela.getByLabel("Nome da coluna 1", { exact: true }).fill("Entrada");
  await janela.getByRole("button", { name: "Adicionar coluna" }).click();
  await janela.getByLabel("Nome da coluna 6").fill("Na oficina");
  await semScrollHorizontal(dela);
  await janela.getByRole("button", { name: "Guardar colunas" }).click();
  await expect(janela).toHaveCount(0);
  const oficina = (await dados<{ colunas: { id: string; nome: string }[] }>(dono.api.get("/api/loja/quadro"))).colunas[5].id;

  // Sem atualizar a página, o vendedor já tem a coluna nova.
  const entrada = await verColuna(dele, "consultas", "Entrada");
  const computador = viewport!.width >= 1024, grupo = dele.getByRole("group", { name: "Colunas do quadro" });
  if (computador) {
    const caixa = (await grupo.boundingBox())!;
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(viewport!.height);
    // Pelo fundo de uma coluna, o quadro desliza e nenhum cartão sai do sítio.
    const vazio = (await coluna(dele, "Alterações pedidas").boundingBox())!;
    await dele.mouse.move(vazio.x + 150, vazio.y + vazio.height - 30); await dele.mouse.down(); await dele.mouse.move(vazio.x - 150, vazio.y + vazio.height - 30, { steps: 6 }); await dele.mouse.up();
    expect(await grupo.evaluate((e) => e.scrollLeft)).toBeGreaterThan(200);
    await grupo.focus(); await dele.keyboard.press("ArrowLeft"); await dele.keyboard.press("ArrowLeft"); await expect.poll(() => grupo.evaluate((e) => e.scrollLeft)).toBeLessThan(50);
  }
  await expect(entrada.getByText(numero)).toBeVisible();
  await mover(dele, numero, "Mover para Na oficina");
  await expect((await verColuna(dele, oficina, "Na oficina")).getByText(numero)).toBeVisible();
  // O nome da loja aparece também na lista de consultas.
  await dele.goto("/painel/consultas"); await expect(dele.getByRole("listitem").filter({ hasText: numero }).getByText("Na oficina")).toBeVisible();

  // Eliminar com uma consulta lá dentro pergunta para onde vai.
  await dela.reload(); await dela.getByRole("button", { name: "Personalizar colunas" }).click();
  await janela.getByRole("button", { name: 'Eliminar "Na oficina"' }).click();
  await janela.getByRole("button", { name: "Guardar colunas" }).click();
  await expect(janela.getByText("Escolha para onde vão estas consultas.")).toBeVisible();
  await janela.getByLabel('1 consulta de "Na oficina" vai para').selectOption("consultas");
  await janela.getByRole("button", { name: "Guardar colunas" }).click();
  await expect((await verColuna(dela, "consultas", "Entrada")).getByText(numero)).toBeVisible();
});

test("a resposta está alinhada nas duas listas, e o sino fica a meio", async ({ browser, contextOptions, viewport }) => {
  const dono = await criarConta("lojista", "Alda Alinha"); await criarConsulta(dono);
  const page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage(), meio = async (l: Locator) => { const c = (await l.boundingBox())!; return c; };
  const resposta = async (url: string) => { await page.goto(url); const linha = page.getByRole("listitem").filter({ hasText: /TA-/ }).first(); await expect(linha).toBeVisible(); return { linha: await meio(linha), preco: await meio(linha.locator("strong").last()), abrir: await meio(linha.getByRole("link", { name: /^Ver o resultado/ })) }; };
  const a = await resposta("/painel/consultas"), b = await resposta("/painel/colaboradores");
  expect(Math.abs((a.preco.x + a.preco.width - a.linha.x) - (b.preco.x + b.preco.width - b.linha.x))).toBeLessThanOrEqual(1);
  const sino = await meio(page.getByRole("button", { name: /^Notificações/ })), placa = await meio(page.getByRole("button", { name: /^A sua conta/ })), antes = await meio(viewport!.width >= 768 ? page.getByRole("banner").getByRole("combobox").or(page.getByRole("banner").getByRole("searchbox")).first() : page.getByRole("banner").getByRole("link", { name: "TabelAuto" }));
  expect(Math.abs((sino.x - (antes.x + antes.width)) - (placa.x - (sino.x + sino.width)))).toBeLessThanOrEqual(3);
});

test("um particular não tem quadro", async ({ browser, contextOptions, viewport }) => {
  const p = await criarConta("particular", "Paulo Particular"), page = await (await abrirComo(browser, p, { ...contextOptions, viewport })).newPage();
  await page.goto("/painel/quadro");
  await expect(page.getByRole("heading", { name: "Não tem acesso a esta página" })).toBeVisible();
  expect((await p.api.get("/api/processos?coluna=consultas")).status()).toBe(403);
});
