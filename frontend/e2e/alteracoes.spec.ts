import { expect, test } from "@playwright/test";
import { abrirComo, agirNoProcesso, criarConsulta, criarConta, criarGerente, criarVendedor, dados } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

type Detalhe = { processo: { estado: string; minimo: number | null }; consulta: { valor: number; contas: { reparacao: number } } };
test("o vendedor indica o preço, o gerente pede dois pontos, e aceitá-los aprova até à proposta", async ({ browser, contextOptions, viewport }) => {
  test.setTimeout(120_000);
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Alda Altera"), vendedor = await criarVendedor(dono, "Ivo Indica"), gerente = await criarGerente(dono, "Pia Pede"), { id } = await criarConsulta(vendedor);
  const url = `/comprar/profissional?passo=resultado&consulta=${id}`, dele = await (await abrirComo(browser, vendedor, opcoes)).newPage(), painel = dele.getByRole("region", { name: "Percurso na loja" });
  await dele.goto(url); await painel.getByRole("button", { name: "Mudar estado" }).click(); await dele.getByRole("dialog").getByRole("button", { name: /Pedir avaliação do gerente/ }).click();
  const pedir = dele.getByRole("dialog", { name: "Pedir avaliação do gerente" });
  await pedir.getByText("Intervalo", { exact: true }).click(); await pedir.getByLabel("De", { exact: true }).fill("5000"); await pedir.getByLabel("Até", { exact: true }).fill("6000");
  await expect(pedir.getByRole("list", { name: "A este preço" }).getByRole("listitem")).toHaveCount(2); await semScrollHorizontal(dele);
  await pedir.getByRole("button", { name: "Pedir avaliação" }).click(); await expect(painel.getByText(/Preço a apresentar ao cliente/)).toBeVisible();

  const dela = await (await abrirComo(browser, gerente, opcoes)).newPage(), doGerente = dela.getByRole("region", { name: "Percurso na loja" });
  await dela.goto(url); await doGerente.getByRole("button", { name: "Pedir alterações" }).click();
  const alterar = dela.getByRole("dialog", { name: "Pedir alterações" }); await expect(alterar.getByText(/^Agora: 5.?000.* a 6.?000/)).toBeVisible();
  await alterar.getByRole("button", { name: "Pedir alterações" }).click(); await expect(alterar.getByText("Escolha pelo menos um ponto.")).toBeVisible();
  await alterar.getByRole("checkbox", { name: "Preço a apresentar" }).check(); await alterar.getByText("Intervalo", { exact: true }).click(); await alterar.getByLabel("De", { exact: true }).fill("4500"); await alterar.getByLabel("Até", { exact: true }).fill("5500");
  await alterar.getByRole("checkbox", { name: "Reparações e despesas" }).check(); await alterar.getByLabel("Valor pedido").fill("900"); await semScrollHorizontal(dela);
  await alterar.getByRole("button", { name: "Pedir alterações" }).click(); await expect(dela.getByText(/Quem fez a consulta recebe um aviso/)).toBeVisible();

  await dele.reload(); const pedido = painel.getByRole("region", { name: "Alterações pedidas" }); await expect(pedido.getByRole("listitem")).toHaveCount(2); await semScrollHorizontal(dele);
  await pedido.getByRole("button", { name: "Aceitar alterações" }).click(); await dele.getByRole("dialog", { name: "Aceitar alterações" }).getByRole("button", { name: "Aceitar alterações" }).click();
  await expect(painel.getByText("Aprovada", { exact: true }).first()).toBeVisible();
  const d = await dados<Detalhe>(vendedor.api.get(`/api/processos/${id}`)); expect([d.processo.estado, d.processo.minimo, d.consulta.valor, d.consulta.contas.reparacao]).toEqual(["aprovada", 4500, 5500, 900]);
  await dela.goto("/painel"); await dela.getByRole("button", { name: /Notificações/ }).click(); await expect(dela.getByText("Alterações aceites")).toBeVisible();

  // A proposta abre no preço de início. Acima do máximo não segue; abaixo do intervalo, só avisa.
  await painel.getByRole("button", { name: "Enviar proposta" }).click(); const janela = dele.getByRole("dialog", { name: "Proposta ao cliente" }), preco = janela.getByLabel("Preço", { exact: true });
  await expect(preco).toHaveValue(/4\.500/); await janela.getByLabel("Nome do cliente").fill("Sra. Reis"); await preco.fill("5501"); await janela.getByRole("button", { name: "Criar proposta" }).click(); await expect(janela.getByText(/O máximo aprovado é/)).toBeVisible();
  await preco.fill("4400"); await expect(janela.getByText(/abaixo do intervalo aprovado/)).toBeVisible(); await semScrollHorizontal(dele);
  await janela.getByRole("button", { name: "Criar proposta" }).click(); await expect(dele.getByRole("dialog", { name: "Proposta criada" })).toBeVisible();
});

test("a vender: um ponto só em texto volta ao gerente, e a proposta não desce do mínimo", async ({ browser, contextOptions, viewport }) => {
  test.setTimeout(120_000);
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Vânia Vende"), vendedor = await criarVendedor(dono, "Rui Responde"), gerente = await criarGerente(dono, "Lena Limita");
  const { id } = await dados<{ id: string }>(vendedor.api.post("/api/conta/consultas", { data: { entrada: { operacao: "vender", marca: "Renault", modelo: "clio", ano: 2018, km: 90_000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 }, contas: { operacao: "vender", objetivo: 1500, reparacao: 600, preco: 9000, iva: true } } }));
  await agirNoProcesso(vendedor, id, { acao: "pedir", posicao: { de: null, ate: 13_000 } }); await agirNoProcesso(gerente, id, { acao: "devolver", pedido: { lucro: { objetivo: 1800 }, carro: "Confirme a versão." } });
  const page = await (await abrirComo(browser, vendedor, opcoes)).newPage(), painel = page.getByRole("region", { name: "Percurso na loja" });
  await page.goto(`/vender/profissional?passo=resultado&consulta=${id}`); await expect(painel.getByRole("region", { name: "Alterações pedidas" }).getByText("Confirme a versão.")).toBeVisible(); await expect(painel.getByRole("button", { name: "Aceitar alterações" })).toHaveCount(0);
  await painel.getByRole("button", { name: "Ajustar e responder" }).click(); const j = page.getByRole("dialog", { name: "Pedir nova avaliação" });
  await expect(j.getByLabel("Quanto quer ganhar")).toHaveValue(/1\.800/); await expect(j.getByLabel("Preço", { exact: true })).toHaveValue(/13\.000/); await j.getByLabel("Mensagem (opcional)").fill("É a versão certa."); await semScrollHorizontal(page);
  await j.getByRole("button", { name: "Pedir avaliação" }).click(); await expect(painel.getByText("Em avaliação", { exact: true })).toBeVisible();

  const dela = await (await abrirComo(browser, gerente, opcoes)).newPage(); await dela.goto(`/vender/profissional?passo=resultado&consulta=${id}`); await dela.getByRole("region", { name: "Percurso na loja" }).getByRole("button", { name: "Aprovar" }).click();
  const aprovar = dela.getByRole("dialog", { name: "Aprovar" }); await expect(aprovar.getByLabel("Preço a anunciar (opcional)")).toHaveValue(/13\.000/); await aprovar.getByLabel("Mínimo a aceitar (opcional)").fill("12000"); await semScrollHorizontal(dela);
  await aprovar.getByRole("button", { name: "Aprovar" }).click(); await expect(dela.getByText(/Consulta aprovada/)).toBeVisible();
  await page.reload(); await painel.getByRole("button", { name: "Enviar proposta" }).click(); const janela = page.getByRole("dialog", { name: "Proposta ao cliente" }); await janela.getByLabel("Nome do cliente").fill("Sr. Lima");
  await janela.getByLabel("Preço", { exact: true }).fill("11999"); await janela.getByRole("button", { name: "Criar proposta" }).click(); await expect(janela.getByText(/O mínimo aprovado é/)).toBeVisible();
  await janela.getByLabel("Preço", { exact: true }).fill("12500"); await janela.getByRole("button", { name: "Criar proposta" }).click(); await expect(page.getByRole("dialog", { name: "Proposta criada" })).toBeVisible();
});
