import { House } from "lucide-react";
import type { ReactNode } from "react";
import { IconeConsulta } from "@/components/consultas/IconeConsulta";
import { IconeChat, IconeConsultas, IconeEquipa, IconeGaragem, IconeMercado, IconePainel, IconeQuadro } from "@/components/base/IconesFerramenta";
import { caminhoDe } from "@/lib/percurso";
import { estiloPagina } from "@/lib/cores";
import { perfilDe, pode } from "@/lib/permissoes";
import type { Conta } from "@/types/conta.types";

export interface PaginaMenu { href: string; nome: string; icone: ReactNode; atual: boolean; /** Mensagens por ler, no chat. */ porLer?: number }

/** As páginas de quem tem sessão. Comprar e vender vão logo para o formulário certo, porque já se sabe o tipo de conta. O grupo da loja só tem o que a função da pessoa permite. */
export function paginasDoPainel(conta: Conta, caminho: string, porLer = 0): { nome: string; paginas: PaginaMenu[] }[] {
  const tipo = perfilDe(conta);
  const em = (zona: string) => caminho === zona || caminho.startsWith(`${zona}/`);
  const mercado = { href: "/painel/mercado", nome: "Mercado", icone: <IconeMercado style={estiloPagina("mercado")} />, atual: em("/painel/mercado") };
  const chat = { href: "/painel/chat", nome: "Chat", icone: <IconeChat style={estiloPagina("chat")} />, atual: em("/painel/chat"), porLer };
  return [
    { nome: "Geral", paginas: [
      { href: "/painel", nome: "Painel", icone: <IconePainel style={estiloPagina("painel")} />, atual: caminho === "/painel" },
      { href: "/painel/consultas", nome: "Consultas", icone: <IconeConsultas style={estiloPagina("consultas")} />, atual: em("/painel/consultas") },
      ...(pode(conta, "garagem:usar") ? [{ href: "/painel/garagem", nome: "Garagem", icone: <IconeGaragem style={estiloPagina("garagem")} />, atual: em("/painel/garagem") }] : []),
      ...(pode(conta, "solicitacoes:fazer") ? [mercado] : []),
      // Quem é de uma loja tem o chat junto do resto da loja.
      ...(pode(conta, "chat:conversar") && !pode(conta, "chat:usar") ? [chat] : []),
    ] },
    { nome: "Ferramentas", paginas: [
      { href: caminhoDe("comprar", tipo), nome: "Comprar", icone: <IconeConsulta tipo="comprar" cor />, atual: em("/comprar") },
      { href: caminhoDe("vender", tipo), nome: "Vender", icone: <IconeConsulta tipo="vender" cor />, atual: em("/vender") },
      { href: "/comparar", nome: "Comparar", icone: <IconeConsulta tipo="comparar" cor />, atual: em("/comparar") },
      { href: "/avancado", nome: "Calculadora", icone: <IconeConsulta tipo="calculadora" cor />, atual: em("/avancado") },
    ] },
    { nome: "Loja", paginas: [
      ...(pode(conta, "processos:usar") ? [{ href: "/painel/quadro", nome: "Quadro", icone: <IconeQuadro style={estiloPagina("quadro")} />, atual: em("/painel/quadro") }] : []),
      ...(conta.loja && pode(conta, "mercado:ver") ? [mercado] : []),
      ...(pode(conta, "colaboradores:gerir") ? [{ href: "/painel/colaboradores", nome: "Colaboradores", icone: <IconeEquipa style={estiloPagina("equipa")} />, atual: em("/painel/colaboradores") }] : []),
      ...(pode(conta, "chat:usar") ? [chat] : []),
    ] },
  ].filter((g) => g.paginas.length > 0);
}

const PAGINAS = [
  { href: "/comprar", nome: "Comprar", icone: <IconeConsulta tipo="comprar" cor /> }, { href: "/vender", nome: "Vender", icone: <IconeConsulta tipo="vender" cor /> },
  { href: "/comparar", nome: "Comparar", icone: <IconeConsulta tipo="comparar" cor /> }, { href: "/avancado", nome: "Calculadora", icone: <IconeConsulta tipo="calculadora" cor /> },
];

/** As páginas de quem não tem sessão. */
export const paginasDoSite = (caminho: string): PaginaMenu[] => PAGINAS.map((p) => ({ ...p, atual: caminho.startsWith(p.href) }));
export const inicio = (caminho: string): PaginaMenu => ({ href: "/", nome: "Início", icone: <House aria-hidden strokeWidth={1.75} />, atual: caminho === "/" });
export const entradaDe = (caminho: string) => ({ href: "/entrar", texto: "Iniciar sessão", atual: caminho === "/entrar" });
