import { expect, test } from "@playwright/test";
import { abrirComo, agirNoProcesso, criarConsulta, criarConta, criarGerente, criarVendedor, dados, lerEmail, lerPdf, novoEmail } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

test("da aprovação ao cliente: a proposta segue por email e por link, sem as contas da loja", async ({ browser, contextOptions, viewport }) => {
  test.setTimeout(120_000);
  const opcoes = { ...contextOptions, viewport }, dono = await criarConta("lojista", "Paulo Propõe"), vendedor = await criarVendedor(dono, "Rute Vende"), gerente = await criarGerente(dono, "Gustavo Aprova"), cliente = novoEmail();
  const { id } = await criarConsulta(vendedor), page = await (await abrirComo(browser, vendedor, opcoes)).newPage(), painel = page.getByRole("region", { name: "Percurso na loja" });
  await page.goto(`/comprar/profissional?passo=resultado&consulta=${id}`);
  await expect(painel.getByText(/peça primeiro a avaliação do gerente/)).toBeVisible(); await expect(painel.getByRole("button", { name: "Enviar proposta" })).toHaveCount(0);
  await agirNoProcesso(vendedor, id, { acao: "pedir" }); await agirNoProcesso(gerente, id, { acao: "aprovar", valor: 5432 });
  await page.reload();
  await painel.getByRole("button", { name: "Enviar proposta" }).click();
  const janela = page.getByRole("dialog", { name: "Proposta ao cliente" });
  await janela.getByLabel("Nome do cliente").fill("Sr. Alves"); await janela.getByLabel("Preço", { exact: true }).fill("6000");
  await janela.getByLabel("Mensagem (opcional)").fill("Pagamos no próprio dia."); await janela.getByLabel("Email do cliente (opcional)").fill(cliente);
  await janela.getByRole("button", { name: "Criar e enviar" }).click(); await expect(janela.getByText(/O máximo aprovado é/)).toBeVisible();
  await janela.getByLabel("Preço", { exact: true }).fill("5100"); await janela.getByRole("button", { name: "Criar e enviar" }).click();
  const criada = page.getByRole("dialog", { name: "Proposta criada" }); await expect(criada).toBeVisible(); await semScrollHorizontal(page);
  await criada.getByRole("button", { name: "Fechar" }).click();
  await expect(painel.getByText("Proposta ao cliente", { exact: true })).toBeVisible(); await expect(painel.getByText(/Sr\. Alves/)).toBeVisible();

  // O cliente não tem conta.
  const email = await lerEmail(cliente, /Proposta/), url = new URL(email.texto.match(/https?:\/\/\S+\/proposta\/[0-9a-f]{32}/)![0]); expect(email.anexos).toHaveLength(1);
  const dele = await (await browser.newContext(opcoes)).newPage(); await dele.goto(url.pathname);
  await expect(dele.getByRole("heading", { level: 1, name: "Proposta para comprar o seu veículo" })).toBeVisible(); await expect(dele.getByText(/^5.?100/)).toBeVisible(); await semScrollHorizontal(dele);
  const descarga = dele.waitForEvent("download"); await dele.getByRole("button", { name: "Descarregar PDF" }).click();
  const partes: Buffer[] = []; for await (const p of await (await descarga).createReadStream()) partes.push(p as Buffer);
  const { consulta } = await dados<{ consulta: { numero: string } }>(vendedor.api.get(`/api/processos/${id}`)), pdf = await lerPdf(Buffer.concat(partes)), pagina = await dele.content();
  expect(pdf).toMatch(/5\.100/); expect(pdf).toContain("Sr. Alves"); expect(pdf).toContain("Pagamos no próprio dia."); expect(pdf).toContain("Rute Vende");
  for (const texto of [pdf, pagina]) { expect(texto).not.toContain(consulta.numero); expect(texto).not.toMatch(/5\.?432|[Mm]áximo|[Ll]ucro|[Dd]espesas/); }

  await painel.getByRole("button", { name: "Desativar a proposta para Sr. Alves" }).click(); await expect(painel.getByText(/Desativada/)).toBeVisible();
  await dele.reload(); await expect(dele.getByText("Esta proposta já não está disponível")).toBeVisible();
});
