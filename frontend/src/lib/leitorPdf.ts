import type { TextItem } from "pdfjs-dist/types/src/display/api";
import type { PaginaPdf } from "@/types/partilha.types";

/** Pontos por píxel. Chega para ampliar a página ao dobro sem se ver desfocada. */
const NITIDEZ = 3;

/** O relevo do logótipo são três cópias do nome quase no mesmo sítio. Quem ouve a página só precisa de uma. */
const semRelevo = (textos: TextItem[]) => textos.filter((t, i) => !t.str.trim() || !textos.slice(0, i).some((o) => o.str === t.str && Math.hypot(o.transform[4] - t.transform[4], o.transform[5] - t.transform[5]) < 2));

/** Desenha cada página do PDF. O leitor é pesado, por isso só se carrega quando alguém abre um documento. */
export async function desenharPaginas(ficheiro: Blob): Promise<PaginaPdf[]> {
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const porta = new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
  const trabalho = pdf.PDFWorker.create({ port: porta });
  const leitura = pdf.getDocument({ data: new Uint8Array(await ficheiro.arrayBuffer()), worker: trabalho });
  try {
    const documento = await leitura.promise, paginas: PaginaPdf[] = [];
    for (let n = 1; n <= documento.numPages; n++) {
      const pagina = await documento.getPage(n), vista = pagina.getViewport({ scale: NITIDEZ }), tela = document.createElement("canvas");
      tela.width = Math.floor(vista.width); tela.height = Math.floor(vista.height);
      const [texto, notas] = await Promise.all([pagina.getTextContent(), pagina.getAnnotations(), pagina.render({ canvas: tela, viewport: vista }).promise]);
      paginas.push({
        tela,
        texto: semRelevo(texto.items.filter((i) => "str" in i)).map((i) => i.str + (i.hasEOL ? "\n" : "")).join(""),
        // Em percentagem, para acompanharem a página quando se amplia.
        ligacoes: notas.filter((a) => a.url).map((a) => {
          const [x1, y1] = vista.convertToViewportPoint(a.rect[0], a.rect[1]), [x2, y2] = vista.convertToViewportPoint(a.rect[2], a.rect[3]);
          return { url: a.url as string, x: (Math.min(x1, x2) / vista.width) * 100, y: (Math.min(y1, y2) / vista.height) * 100, largura: (Math.abs(x2 - x1) / vista.width) * 100, altura: (Math.abs(y2 - y1) / vista.height) * 100 };
        }),
      });
    }
    return paginas;
  } finally {
    await leitura.destroy();
    trabalho.destroy();
    porta.terminate();
  }
}
