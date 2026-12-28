import type { CSSProperties } from "react";
import type { TipoConsulta } from "@/types/consulta.types";

/**
 * A cor de cada ferramenta: a mesma no menu, nas listas e no relatório em PDF. É o único sítio onde se escolhe.
 * "destaque" é para gráficos, linhas e detalhes; "texto" é o tom que se lê sobre branco e sobre "fundo" (4,5:1 ou mais).
 * Os quatro destaques distinguem-se também por quem não vê bem as cores. Verde e vermelho ficam para bom e mau.
 */
export const CORES_FERRAMENTA: Record<TipoConsulta, { destaque: string; texto: string; fundo: string }> = {
  comprar: { destaque: "#1a56c4", texto: "#1a56c4", fundo: "#e6eefb" },
  vender: { destaque: "#e0a100", texto: "#7a5200", fundo: "#fff1c2" },
  comparar: { destaque: "#0e9f9a", texto: "#0b6b70", fundo: "#d9f2f1" },
  calculadora: { destaque: "#b06ae8", texto: "#7a34b0", fundo: "#f3e8fd" },
};

/** As cores de uma ferramenta em variáveis de CSS, para quem está dentro: text-(--f-texto), bg-(--f-fundo)… */
export function estiloFerramenta(tipo: TipoConsulta): CSSProperties {
  const c = CORES_FERRAMENTA[tipo];
  return { "--f-destaque": c.destaque, "--f-texto": c.texto, "--f-fundo": c.fundo, "--f-forca": 0.45 } as CSSProperties;
}
