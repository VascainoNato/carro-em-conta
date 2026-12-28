import type { Tom } from "@/types/ecra.types";

const PONTOS: Record<Tom, string> = { bom: "bg-bom", atencao: "bg-atencao", mau: "bg-mau" };
/** Em que ponto vai uma consulta na loja. O ponto ajuda, mas quem o diz é o texto. */
export function SeloEstado({ nome, tom, grande }: { nome: string; tom: Tom | null; grande?: boolean }) {
  return <span className={`inline-flex items-center gap-2 whitespace-nowrap ${grande ? "text-lg font-semibold" : "font-medium"}`}><span aria-hidden className={`shrink-0 rounded-full ${grande ? "size-3" : "size-2"} ${tom ? PONTOS[tom] : "bg-primary"}`} />{nome}</span>;
}
