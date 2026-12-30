import { expect, test, type Page } from "@playwright/test";
import { abrirComo, CLIO, criarConta, dados, type Pessoa } from "./apoio/contas";
import { semScrollHorizontal } from "./apoio/pagina";

async function pedir(p: Pessoa, zona: string, carro: { marca: string; modelo: string } = { marca: CLIO.marca, modelo: CLIO.modelo }) {
  const { id } = await dados<{ id: string }>(p.api.post("/api/conta/consultas", { data: { tipo: "avaliacao", entrada: { ...CLIO, ...carro, operacao: "vender" }, contas: null, interesse: { intencao: "negocio", prazo: "1-mes" } } }));
  await dados(p.api.post("/api/solicitacoes", { data: { consulta: id, zonas: [zona], confirmo: true } }));
}
const mapaDe = (page: Page) => page.getByRole("group", { name: "Mapa dos pedidos" });
/** Espera que a câmara pare. */
async function parado(page: Page, pin: ReturnType<Page["locator"]>) {
  let antes = "";
  await expect(async () => { const c = JSON.stringify(await pin.boundingBox()), igual = c === antes; antes = c; expect(igual).toBe(true); }).toPass({ intervals: [250], timeout: 15_000 });
  return (await pin.boundingBox())!;
}

test("o mapa arrasta-se e aproxima-se sem mexer nos distritos, atende-se um distrito nele e um pedido novo chega em direto", async ({ browser, contextOptions, viewport }, info) => {
  test.setTimeout(120_000);
  // Cada tamanho de ecrã tem o seu distrito: correm ao mesmo tempo, e uma loja vê os pedidos de todos.
  const grande = info.project.name === "computador", [zona, codigo, outro, novo] = grande ? ["Guarda", "0907", "0902", "Almeida"] : ["Vila Real", "1703", "1706", "Montalegre"];
  const [dono, ana, rui] = await Promise.all([criarConta("lojista", "Gui Mapa", codigo), criarConta("particular", "Ana Ponto", codigo), criarConta("particular", "Rui Direto", outro)]); await pedir(ana, zona);
  const erros: string[] = [], page = await (await abrirComo(browser, dono, { ...contextOptions, viewport })).newPage(); page.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); }); page.on("pageerror", (e) => erros.push(e.message));
  const foto = (nome: string) => process.env.FOTOS ? page.screenshot({ path: `${process.env.FOTOS}/${nome}-${info.project.name}.png`, fullPage: true }) : null;
  await page.goto("/painel/mercado?ver=solicitacoes"); const mapa = mapaDe(page), pin = mapa.getByRole("button", { name: /^Pedido: Renault/ }).first(), distritos = page.getByRole("button", { name: "Distritos que atendo (1)" });
  await expect(mapa).toHaveAttribute("aria-busy", "false"); await expect(pin).toBeVisible(); await semScrollHorizontal(page); const p0 = await parado(page, pin); await foto("m-mapa");

  await mapa.scrollIntoViewIfNeeded(); const p1 = await parado(page, pin), c = (await mapa.boundingBox())!, x = c.x + c.width * 0.75, y = c.y + c.height * 0.55; expect(p0.width).toBeGreaterThanOrEqual(44);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 90, y + 50, { steps: 8 }); await page.mouse.up();
  const p2 = await parado(page, pin); expect(p2.x).toBeLessThan(p1.x - 40); await expect(distritos).toBeVisible();
  if (grande) {
    // Sem Ctrl, o scroll é da página: o mapa só diz como se faz.
    await page.mouse.wheel(0, 40); await expect(mapa.getByText(/\+ scroll para aproximar o mapa/).first()).toBeVisible(); const p3 = await parado(page, pin), centro = [p3.x - 120, p3.y + 60] as const;
    await page.mouse.move(...centro); await page.keyboard.down(process.platform === "darwin" ? "Meta" : "Control"); await page.mouse.wheel(0, -240); await page.keyboard.up(process.platform === "darwin" ? "Meta" : "Control");
    const p4 = await parado(page, pin); expect(p4.x - centro[0]).toBeGreaterThan(p3.x - centro[0] + 15);
  }
  await mapa.getByRole("button", { name: "Afastar" }).click(); await parado(page, pin); await mapa.getByRole("button", { name: "Ver em 2D" }).click(); await expect(mapa.getByRole("button", { name: "Ver em 3D" })).toBeVisible(); await foto("m-plano"); await mapa.getByRole("button", { name: "Ver em 3D" }).click(); await expect(mapa.getByRole("button", { name: "Ver em 2D" })).toBeVisible();
  await expect(distritos).toBeVisible();
  // Carregar num pin abre o cartão por cima do mapa; Esc fecha-o e devolve o foco ao pin.
  await pin.focus(); await page.keyboard.press("Enter"); const cartao = mapa.getByRole("region", { name: "Pedido escolhido" }); await expect(cartao.getByText(/^Ana · Quer vender/)).toBeVisible(); await expect(cartao.getByText("Chegou hoje")).toBeVisible(); const larga = async () => { const [a, b] = await Promise.all([mapa.locator("canvas").boundingBox(), mapa.boundingBox()]); return Math.abs(a!.width - b!.width) < 4 && Math.abs(a!.height - b!.height) < 4; };
  expect(await larga()).toBe(true); if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/m-vista-${info.project.name}.png` }); await foto("m-cartao"); expect(await larga()).toBe(true); await page.keyboard.press("Escape"); await expect(cartao).toHaveCount(0); await expect(pin).toBeFocused();
  await mapa.getByRole("button", { name: "Continente" }).click(); await parado(page, pin); await foto("m-pais");

  // Um pedido novo aparece sem recarregar a página.
  await pedir(rui, zona, { marca: "Renault", modelo: "megane" }); await expect(mapa.getByText(`Novo pedido em ${novo}`)).toBeVisible({ timeout: 15_000 }); await foto("m-novo");
  await mapa.getByRole("button", { name: "Ver", exact: true }).click(); await expect(page.getByRole("dialog", { name: /Mégane|Megane/i })).toBeVisible(); await page.keyboard.press("Escape"); await expect(mapa.getByText(/^Novo pedido/)).toHaveCount(0);

  // Ir a um distrito que a loja não atende não o escolhe: isso pede-se à parte, e confirma-se.
  await page.getByLabel("Ir para um concelho ou distrito").fill("Coimbra"); await page.getByRole("option", { name: "Distrito: Coimbra" }).click(); const zonaEscolhida = mapa.getByRole("region", { name: "Zona escolhida" });
  await expect(zonaEscolhida.getByText(/A loja não atende/)).toBeVisible(); await expect(distritos).toBeVisible(); await foto("m-coimbra"); await zonaEscolhida.getByRole("button", { name: "Atender este distrito" }).click();
  await page.getByRole("dialog", { name: "Atender Coimbra?" }).getByRole("button", { name: "Atender" }).click(); await expect(page.getByText("A loja passou a atender Coimbra.")).toBeVisible(); await expect(page.getByRole("button", { name: "Distritos que atendo (2)" })).toBeVisible();
  await zonaEscolhida.getByRole("button", { name: "Deixar de atender" }).click(); await page.getByRole("dialog", { name: "Deixar de atender Coimbra?" }).getByRole("button", { name: "Deixar de atender" }).click(); await expect(distritos).toBeVisible(); await semScrollHorizontal(page);

  // Sair da página e voltar: o mapa em 3D continua lá, e não o plano.
  if (grande) { await page.getByRole("link", { name: "Garagem", exact: true }).first().click(); await expect(page).toHaveURL(/garagem/); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await page.goBack(); await expect(mapa).toHaveAttribute("aria-busy", "false"); await expect(mapa.getByRole("button", { name: "Ver em 2D" })).toBeVisible(); await expect(pin).toBeVisible(); }
  expect(erros).toEqual([]);
});
