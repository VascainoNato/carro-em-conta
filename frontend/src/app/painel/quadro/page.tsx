import type { Metadata } from "next";
import { PaginaQuadro } from "./quadro";

export const metadata: Metadata = { title: "Quadro | TabelAuto", description: "As consultas da loja, da pesquisa ao negócio." };

export default function Pagina() {
  return <PaginaQuadro />;
}
