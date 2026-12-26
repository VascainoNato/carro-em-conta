import { Calculator, CarFront, History, House, LayoutDashboard, Scale, Tag } from "lucide-react";
import type { ReactNode } from "react";
import { caminhoDe } from "@/lib/percurso";
import type { Perfil } from "@/types/simulacao.types";

export interface PaginaMenu { href: string; nome: string; icone: ReactNode; atual: boolean }

/** As páginas de quem tem sessão. Comprar e vender vão logo para o formulário certo, porque já se sabe o tipo de conta. */
export function paginasDoPainel(tipo: Perfil, caminho: string): { nome: string; paginas: PaginaMenu[] }[] {
  const em = (zona: string) => caminho === zona || caminho.startsWith(`${zona}/`);
  return [
    { nome: "Geral", paginas: [
      { href: "/painel", nome: "Painel", icone: <LayoutDashboard aria-hidden />, atual: caminho === "/painel" },
      { href: "/painel/consultas", nome: "Consultas", icone: <History aria-hidden />, atual: em("/painel/consultas") },
    ] },
    { nome: "Ferramentas", paginas: [
      { href: caminhoDe("comprar", tipo), nome: "Comprar", icone: <CarFront aria-hidden />, atual: em("/comprar") },
      { href: caminhoDe("vender", tipo), nome: "Vender", icone: <Tag aria-hidden />, atual: em("/vender") },
      { href: "/comparar", nome: "Comparar", icone: <Scale aria-hidden />, atual: em("/comparar") },
      { href: "/avancado", nome: "Calculadora", icone: <Calculator aria-hidden />, atual: em("/avancado") },
    ] },
  ];
}

const PAGINAS = [
  { href: "/comprar", nome: "Comprar", icone: <CarFront aria-hidden /> }, { href: "/vender", nome: "Vender", icone: <Tag aria-hidden /> },
  { href: "/comparar", nome: "Comparar", icone: <Scale aria-hidden /> }, { href: "/avancado", nome: "Calculadora", icone: <Calculator aria-hidden /> },
];

/** As páginas de quem não tem sessão. */
export const paginasDoSite = (caminho: string): PaginaMenu[] => PAGINAS.map((p) => ({ ...p, atual: caminho.startsWith(p.href) }));
export const inicio = (caminho: string): PaginaMenu => ({ href: "/", nome: "Início", icone: <House aria-hidden />, atual: caminho === "/" });
export const entradaDe = (caminho: string) => ({ href: "/entrar", texto: "Entrar", atual: caminho === "/entrar" });
