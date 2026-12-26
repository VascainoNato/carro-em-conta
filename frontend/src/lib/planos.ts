import type { Perfil } from "@/types/simulacao.types";
import { formatarContas, formatarNumero, formatarValor, plural } from "./formatar";
import { caminhoRegisto } from "./registo";

export type Ciclo = "mensal" | "semestral" | "anual";
export interface VistaPlano {
  id: string; nome: string; resumo: string; preco: string; /** O que vem a seguir ao preço, como "/mês". */ unidade: string; conta: string;
  pontos: { texto: string; tem: boolean }[]; destaque: string | null;
}

const PACOTES = [
  { id: "avulsa", nome: "Volta ao Quarteirão", resumo: "Para tirar uma dúvida rápida.", consultas: 1, preco: 2.99 },
  { id: "pacote-5", nome: "Passeio de Domingo", resumo: "Para quem anda a ver uns carros.", consultas: 5, preco: 9.99 },
  { id: "pacote-15", nome: "Volta a Portugal", resumo: "Para procurar a sério, de norte a sul.", consultas: 15, preco: 19.99 },
];
const MENSALIDADES = [
  { id: "inicio", nome: "Primeira Mudança", resumo: "Para quem trabalha sozinho.", vendedores: 1, consultas: 60, mensal: 29, semestral: 156, anual: 290, patrocinio: 0 },
  { id: "equipa", nome: "Velocidade de Cruzeiro", resumo: "Para um stand pequeno ou médio.", vendedores: 5, consultas: 400, mensal: 69, semestral: 372, anual: 690, patrocinio: 20 },
  { id: "pro", nome: "Prego a Fundo", resumo: "Para um stand grande.", vendedores: 15, consultas: 2000, mensal: 129, semestral: 696, anual: 1290, patrocinio: 20 },
];
/** O destaque é o maior de cada lista, que é também onde cada consulta sai mais barata. */
const DESTAQUE = "Melhor preço por consulta";
const destaqueDe = (i: number, lista: unknown[]) => (i === lista.length - 1 ? DESTAQUE : null);

export const CICLOS: { valor: Ciclo; rotulo: string }[] = [{ valor: "mensal", rotulo: "Mensal" }, { valor: "semestral", rotulo: "Semestral" }, { valor: "anual", rotulo: "Anual" }];
const PERIODO = { semestral: { meses: 6, texto: "de 6 em 6 meses" }, anual: { meses: 12, texto: "por ano" } };
export const VANTAGEM: Record<Ciclo, string> = {
  mensal: "Paga mês a mês.",
  semestral: "Cerca de 10% de desconto e o preço garantido durante 6 meses.",
  anual: "2 meses grátis, 1 vendedor extra e o preço garantido durante 12 meses.",
};

const TEXTOS = {
  particular: {
    nota: "Sem mensalidade e com IVA incluído. Cada conta nova recebe 3 consultas grátis, uma só vez.", botao: "Criar conta", titulo: "Todas as opções incluem",
    incluem: ["Preço médio e faixa de mercado", "Até quanto oferecer, ou por quanto anunciar", "Comparação entre carros já consultados", "Descidas de preço e dias anunciado", "Oficinas e lojas sugeridas na região"],
    extras: null,
  },
  lojista: {
    nota: "O 1.º mês é grátis. Aos preços junta-se o IVA.", botao: "Começar o mês grátis", titulo: "Todos os planos incluem",
    incluem: ["Tudo o que o particular tem", "Preço máximo de compra para a margem que quer", "Lucro estimado, com reparação e IVA sobre a margem", "Comparação de modelos por lucro e dias até sair do mercado", "Página da loja e gestão de vendedores"],
    extras: { titulo: "Precisa de mais?", pontos: ["Mais 1 vendedor por 9 €/mês", "Mais 50 consultas por 9 €"], fim: "Mais de 15 vendedores ou várias lojas? Fale connosco." },
  },
};

function pacotes(): VistaPlano[] {
  const cada = formatarContas(PACOTES.map((p) => p.preco / p.consultas));
  return PACOTES.map((p, i, lista) => ({
    id: p.id, nome: p.nome, resumo: p.resumo, preco: formatarValor(p.preco), unidade: "", conta: "Pagamento único, IVA incluído", destaque: destaqueDe(i, lista),
    pontos: [plural(p.consultas, "consulta", "consultas"), `${cada[i]} por consulta`, "Válido durante 12 meses"].map((texto) => ({ texto, tem: true })),
  }));
}

function mensalidades(ciclo: Ciclo): VistaPlano[] {
  return MENSALIDADES.map((p, i, lista) => {
    const periodo = ciclo === "mensal" ? null : PERIODO[ciclo];
    return {
      id: p.id, nome: p.nome, resumo: p.resumo, destaque: destaqueDe(i, lista), preco: formatarValor(p[ciclo] / (periodo?.meses ?? 1)), unidade: "/mês",
      conta: periodo ? `${formatarValor(p[ciclo])} + IVA, ${periodo.texto}` : "+ IVA",
      pontos: [
        { texto: `${plural(p.vendedores, "vendedor", "vendedores")}${ciclo === "anual" ? " + 1 extra" : ""}`, tem: true },
        { texto: `${formatarNumero(p.consultas)} consultas por mês`, tem: true },
        p.patrocinio ? { texto: `${p.patrocinio}% de desconto em patrocínios`, tem: true } : { texto: "Sem desconto em patrocínios", tem: false },
      ],
    };
  });
}

export function montarPlanos(perfil: Perfil, ciclo: Ciclo) {
  const lista = perfil === "lojista" ? MENSALIDADES : PACOTES;
  return { ...TEXTOS[perfil], medidas: lista.map((p) => formatarNumero(p.consultas)), unidade: perfil === "lojista" ? "consultas por mês" : "consultas", href: caminhoRegisto(perfil), planos: perfil === "lojista" ? mensalidades(ciclo) : pacotes() };
}
