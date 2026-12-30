import type { CSSProperties } from "react";
import type { TipoConsulta } from "@/types/consulta.types";

/**
 * A cor de cada ferramenta: a mesma no menu, nas listas e no relatório em PDF. É o único sítio onde se escolhe.
 * "destaque" é para gráficos, linhas e detalhes; "texto" é o tom que se lê sobre branco e sobre "fundo" (4,5:1 ou mais).
 * Os cinco destaques distinguem-se também por quem não vê bem as cores. Verde e vermelho ficam para bom e mau.
 */
export const CORES_FERRAMENTA: Record<TipoConsulta, { destaque: string; texto: string; fundo: string }> = {
  comprar: { destaque: "#1a56c4", texto: "#1a56c4", fundo: "#e6eefb" },
  vender: { destaque: "#e0a100", texto: "#7a5200", fundo: "#fff1c2" },
  comparar: { destaque: "#0e9f9a", texto: "#0b6b70", fundo: "#d9f2f1" },
  calculadora: { destaque: "#b06ae8", texto: "#7a34b0", fundo: "#f3e8fd" },
  anuncio: { destaque: "#5f7a8c", texto: "#3c5261", fundo: "#e8eff3" },
};

/** As outras páginas do menu. Nenhuma repete a cor de uma ferramenta. O vermelho de sair é só da porta: o texto ao lado fica na cor normal, para não parecer um erro. */
export const CORES_PAGINA = {
  painel: { destaque: "#ffc933", texto: "#0f2747", fundo: "#e8eef7" },
  consultas: { destaque: "#1e9bd1", texto: "#075f87", fundo: "#e0f2fa" },
  pedidos: { destaque: "#ef7d57", texto: "#963a17", fundo: "#fdebe4" },
  quadro: { destaque: "#f0812b", texto: "#94400a", fundo: "#fdeadb" },
  garagem: { destaque: "#b5764a", texto: "#7a4520", fundo: "#f6e9df" },
  mercado: { destaque: "#93a31f", texto: "#56600f", fundo: "#f2f5d8" },
  equipa: { destaque: "#e0569b", texto: "#a3246a", fundo: "#fce7f1" },
  chat: { destaque: "#7b8cf0", texto: "#4350b8", fundo: "#e9ebfd" },
  conta: { destaque: "#6f9bd8", texto: "#1f4068", fundo: "#e8eef7" },
  sair: { destaque: "#e5484d", texto: "#a81e24", fundo: "#fdebec" },
};
/** O mapa: terra verde e mar azul. Os distritos que a loja atende são mais vivos. As cores fortes ficam para os pins, que dizem há quanto tempo se espera. */
export const CORES_MAPA = { mar: "#cfe2f3", atende: "#a8d391", fora: "#dbe8cf", sobre: "#8cc274", linha: "#f3f9ee", limite: "#3f7d46", escolhida: "#0f2747" };
const variaveis = (c: { destaque: string; texto: string; fundo: string }) =>
  ({ "--f-destaque": c.destaque, "--f-texto": c.texto, "--f-fundo": c.fundo, "--f-forca": 0.45 }) as CSSProperties;
/** As cores de uma ferramenta em variáveis de CSS, para quem está dentro: text-(--f-texto), bg-(--f-fundo)… */
export const estiloFerramenta = (tipo: TipoConsulta) => variaveis(CORES_FERRAMENTA[tipo]);
/** Para dar a um ícone do menu. */
export const estiloPagina = (pagina: keyof typeof CORES_PAGINA): CSSProperties => ({ ...variaveis(CORES_PAGINA[pagina]), color: "var(--f-texto)" });
