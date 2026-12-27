import { apagar, listar } from "./armazem";

const HORA = 3_600_000, DIA = 24 * HORA;
/** O PDF guardado só poupa trabalho: o mesmo resultado, no mesmo dia, usa o mesmo ficheiro. */
const PDF = DIA, LINK = 90 * DIA;
let ultima = 0;

/** Apaga os PDF com mais de um dia e os links fora do prazo ou que o dono já revogou. Os parados ficam. Corre no máximo uma vez por hora, à boleia de quem cria um ficheiro. */
export async function limpar(porAcabar: (codigos: string[]) => Promise<string[]>, comDono: (nome: string) => Promise<string | null>) {
  if (Date.now() - ultima < HORA) return;
  ultima = Date.now();
  const ficheiros = await listar(), velho = (f: { nome: string; escritoEm: number }) => Date.now() - f.escritoEm > (f.nome.endsWith(".pdf") ? PDF : LINK);
  await Promise.all(ficheiros.filter(velho).map((f) => apagar(f.nome)));
  const links = ficheiros.filter((f) => f.nome.endsWith(".json") && !velho(f));
  for (let i = 0; i < links.length; i += 100) {
    const lote = (await Promise.all(links.slice(i, i + 100).map(async ({ nome }) => ({ nome, codigo: await comDono(nome) })))).filter((l) => l.codigo !== null);
    if (!lote.length) continue;
    const ficam = new Set(await porAcabar(lote.map((l) => l.codigo!)));
    await Promise.all(lote.filter((l) => !ficam.has(l.codigo!)).map((l) => apagar(l.nome)));
  }
}
