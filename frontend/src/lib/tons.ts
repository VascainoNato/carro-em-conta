import type { CodigoPreco } from "@/types/avaliacao.types";
import type { Tom } from "@/types/ecra.types";
import type { CodigoVeredicto } from "@/types/simulacao.types";

/** O semáforo do site: verde é bom, amarelo é o normal do mercado ou o que está no limite, vermelho é caro ou difícil. Todas as respostas usam estas cores. */
export const TONS: Record<CodigoPreco | CodigoVeredicto, Tom> = {
  "bom-preco": "bom", compensa: "bom", "cabe-no-mercado": "bom",
  "preco-normal": "atencao", "so-se-baixar": "atencao", apertado: "atencao",
  caro: "mau", "acima-do-limite": "mau", dificil: "mau",
};
export const LUZES: Tom[] = ["bom", "atencao", "mau"];
