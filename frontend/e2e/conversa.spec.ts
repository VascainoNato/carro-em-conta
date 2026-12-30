import { expect, test } from "@playwright/test";
import { abrirComo, agirNoProcesso, CLIO, criarConta, dados, type Pessoa } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

test("da proposta ao negócio: falar com o stand, nova proposta, confirmar e encerrar aos outros", async ({ browser, contextOptions, viewport }, info) => {
  test.setTimeout(150_000); const codigo = info.project.name === "computador" ? "1214" : "1207", opcoes = { ...contextOptions, viewport }, grande = info.project.name === "computador";
  const [dono, outro, ana] = await Promise.all([criarConta("lojista", "Duarte Fala"), criarConta("lojista", "Olga Outra"), criarConta("particular", "Ana Conversa", codigo)]);
  for (const d of [dono, outro]) await dados(d.api.put("/api/loja/solicitacoes/distritos", { data: { zonas: ["Portalegre"] } }));
  const { id } = await dados<{ id: string }>(ana.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: { ...CLIO, operacao: "vender" }, contas: null, interesse: { intencao: "negocio", prazo: "imediato" } } }));
  const pedido = await dados<{ id: string }>(ana.api.post("/api/solicitacoes", { data: { consulta: id, zonas: ["Portalegre"], confirmo: true } }));
  const aceitar = (d: Pessoa) => dados(d.api.post(`/api/loja/solicitacoes/${pedido.id}/aceitar`, { data: { responsavel: d.id } }));
  await aceitar(dono); await aceitar(outro);
  const daLoja = await dados<{ id: string }>(dono.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: { ...CLIO, preco: 9000 }, contas: { operacao: "comprar", objetivo: 1500, reparacao: 0, preco: 9000, iva: true }, solicitacao: pedido.id } }));
  await dados(dono.api.post(`/api/loja/solicitacoes/${pedido.id}/consulta`, { data: { consulta: daLoja.id } }));
  const propor = (preco: number, precoDe: number | null = null) => dados(dono.api.post(`/api/processos/${daLoja.id}/propostas`, { data: { cliente: "Ana Conversa", email: null, precoDe, preco, dias: 10, mensagem: precoDe && "Olá, Ana! Enviamos-lhe a nossa proposta. Podemos ver o veículo quando lhe der jeito." } }));
  await propor(8500, 7800);

  const minha = await (await abrirComo(browser, ana, opcoes)).newPage(); await minha.goto(`/painel/consultas?aba=pedidos&pedido=${pedido.id}`);
  if (!grande) await minha.getByRole("combobox", { name: "Fase", exact: true }).selectOption("proposta");
  const proposta = minha.getByRole("region", { name: "Proposta recebida" }).getByRole("listitem"); await expect(proposta.getByText("Stand Duarte Fala")).toBeVisible(); await expect(proposta.getByText(/8\D?500/)).toBeVisible(); await semScrollHorizontal(minha);
  await proposta.getByRole("button", { name: /^Ações para / }).click(); await minha.getByRole("menuitem", { name: "Ver a proposta" }).click();
  await expect(minha.getByRole("heading", { level: 1, name: "Proposta para comprar o seu veículo" })).toBeVisible(); await expect(minha.getByRole("heading", { name: "Intervalo proposto" })).toBeVisible(); await expect(minha.getByRole("button", { name: "Falar com o stand" })).toBeVisible(); await semScrollHorizontal(minha);
  const foto = (nome: string) => process.env.FOTOS ? minha.screenshot({ path: `${process.env.FOTOS}/${nome}-${info.project.name}.png`, fullPage: true }) : null; await foto("r-proposta");
  const descarga = minha.waitForEvent("download"); await minha.getByRole("button", { name: "Descarregar PDF" }).click(); const pdf = await descarga; if (process.env.FOTOS) await pdf.saveAs(`${process.env.FOTOS}/r-proposta.pdf`);
  await minha.getByRole("link", { name: "Voltar", exact: true }).click(); await expect(minha).toHaveURL(/aba=pedidos/); if (!grande) await minha.getByRole("combobox", { name: "Fase", exact: true }).selectOption("proposta"); await proposta.getByRole("button", { name: /^Ações para / }).click(); await minha.getByRole("menuitem", { name: "Ver a proposta" }).click(); await minha.getByRole("button", { name: "Falar com o stand" }).click(); const janela = minha.getByRole("dialog", { name: /^Falar com Stand Duarte/ }); await expect(janela.getByText(/não é aceitar o preço/)).toBeVisible(); await foto("r-falar"); await expect(janela.getByLabel("A sua primeira mensagem")).toHaveValue(/^Olá! Recebi a proposta do vosso stand para o meu pedido de venda: Renault Clio/); await janela.getByRole("button", { name: "Enviar e abrir o chat" }).click();
  await expect(minha).toHaveURL(/painel\/chat\?conversa=/); const dela = minha.getByRole("log"); await expect(dela.getByText("Proposta do stand")).toBeVisible(); await expect(dela.getByText(/^Olá! Recebi a proposta do vosso stand/)).toBeVisible(); await expect(dela.getByText(/^Olá, Ana! Enviamos-lhe/)).toBeVisible(); await foto("r-chat"); await expect(minha.getByRole("button", { name: /^Nov[ao] / })).toHaveCount(0); await semScrollHorizontal(minha);

  const dele = await (await abrirComo(browser, dono, opcoes)).newPage(); await dele.goto("/painel/chat"); await dele.getByRole("button", { name: /Ana Conversa/ }).click(); const loja = dele.getByRole("log");
  await minha.getByRole("textbox", { name: "Mensagem" }).fill("Podemos ver o veículo no sábado?"); await minha.getByRole("button", { name: "Enviar", exact: true }).click(); await expect(loja.getByText("Podemos ver o veículo no sábado?")).toBeVisible(); await expect(dela.getByText("Podemos ver o veículo no sábado?")).toHaveCount(1);
  await dele.getByRole("textbox", { name: "Mensagem" }).fill("Sim, às 10h."); await dele.getByRole("button", { name: "Enviar", exact: true }).click(); await expect(dela.getByText("Sim, às 10h.")).toBeVisible(); await semScrollHorizontal(dele);
  await propor(8700); await expect(dela.getByText(/8\D?700/)).toBeVisible();

  // Um ficheiro do particular chega ao stand; a outra loja não chega à conversa.
  await minha.locator("input[type=file]").last().setInputFiles({ name: "livrete.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\nteste\n%%EOF") }); await minha.getByRole("button", { name: "Enviar", exact: true }).click(); await expect(loja.getByText("livrete.pdf")).toBeVisible();
  const conversa = new URL(minha.url()).searchParams.get("conversa"); expect((await outro.api.get(`/api/chat/conversas/${conversa}/mensagens`)).status()).toBe(404); expect((await ana.api.get("/api/chat/pessoas")).status()).toBe(403);

  await agirNoProcesso(dono, daLoja.id, { acao: "fechar", precoFinal: 8700 }); await minha.goto("/painel/pedidos"); await expect(minha).toHaveURL(/consultas\?aba=pedidos/); if (!grande) await minha.getByRole("combobox", { name: "Fase", exact: true }).selectOption("conversa");
  await minha.getByRole("region", { name: "Em conversa" }).getByRole("button", { name: /^Ações para / }).click(); await minha.getByRole("menuitem", { name: "Confirmar o negócio" }).click(); await minha.getByRole("dialog", { name: /Fez negócio/ }).getByRole("button", { name: "Confirmar o negócio" }).click();
  await minha.getByRole("dialog", { name: "Quer encerrar a solicitação aos outros stands?" }).getByRole("button", { name: "Encerrar" }).click(); await expect(minha.getByRole("status").filter({ hasText: "Solicitação encerrada." })).toBeVisible();
  const [s] = await dados<{ estado: string; respostas: { stand: string; fase: string }[] }[]>(ana.api.get("/api/solicitacoes")); expect([s.estado, s.respostas.find((r) => r.stand === "Stand Duarte Fala")?.fase]).toEqual(["encerrada", "feito"]);
  // O outro stand é avisado e deixa de ver o contacto; com quem fez negócio, a conversa continua.
  expect(JSON.stringify(await dados(outro.api.get("/api/notificacoes")))).toContain("pedido-encerrado"); expect((await outro.api.get(`/api/loja/solicitacoes/${pedido.id}`)).status()).toBe(404);
  await dele.getByRole("textbox", { name: "Mensagem" }).fill("Obrigado."); await dele.getByRole("button", { name: "Enviar", exact: true }).click(); await expect(loja.getByText("Obrigado.")).toBeVisible();
});
