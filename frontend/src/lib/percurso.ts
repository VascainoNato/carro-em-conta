import type { CarroEscolhido, Etapa, Passo, PassoCalculadora, PassoComparar, Percurso, Situacao } from "@/types/percurso.types";
import type { Operacao, Perfil } from "@/types/simulacao.types";

const NOMES: Record<Passo, string> = { objetivo: "Objetivo", perfil: "Perfil", carro: "O carro", valores: "Valores", resultado: "Resultado" };
const ORDEM = Object.keys(NOMES) as Passo[];

/** No endereço, o vendedor de carros aparece como "profissional", o nome que se usa em Portugal. */
export const caminhoDe = (operacao: Operacao, perfil: Perfil) => `/${operacao}/${perfil === "lojista" ? "profissional" : perfil}`;

/** Junta ao endereço o carro escolhido na página inicial, para chegar ao formulário já preenchido. */
export function comCarro(endereco: string, { marca, modelo, ano }: CarroEscolhido) {
  if (!marca) return endereco;
  return `${endereco}?${new URLSearchParams({ marca, ...(modelo && { modelo }), ...(ano && { ano }) })}`;
}

/** Os passos já feitos têm ligação para voltar atrás. */
function marcarPassos(passos: { id: string; nome: string; href?: string }[], atual: string): Etapa[] {
  const n = passos.findIndex((p) => p.id === atual);
  return passos.map(({ id, nome, href }, i) => ({ id, nome, estado: i < n ? "feita" : i === n ? "atual" : "por-fazer", href: i < n ? href : undefined }));
}

export const etapasComparar = (atual: PassoComparar) => marcarPassos([{ id: "modelos", nome: "Os carros", href: "/comparar" }, { id: "resultado", nome: "Comparação" }], atual);
export const etapasCalculadora = (atual: PassoCalculadora) => marcarPassos([{ id: "carro", nome: "O carro", href: "/avancado" }, { id: "contas", nome: "As contas" }], atual);

/** Com sessão, o objetivo escolhe-se no menu e o perfil é o da conta: começa logo no carro. */
export function montarEtapas(atual: Passo, operacao?: Operacao, perfil?: Perfil, comSessao = false): Etapa[] {
  const hrefs: Partial<Record<Passo, string>> = { objetivo: "/", perfil: `/${operacao}`, ...(operacao && perfil && { carro: caminhoDe(operacao, perfil), valores: `${caminhoDe(operacao, perfil)}?passo=valores` }) };
  return marcarPassos((comSessao ? ORDEM.slice(2) : ORDEM).map((id) => ({ id, nome: NOMES[id], href: hrefs[id] })), atual);
}

/** A situação só muda o percurso do lojista que vende. */
export const percursoDe = (operacao: Operacao, perfil: Perfil, situacao: Situacao): Percurso =>
  perfil === "lojista" && operacao === "vender" && situacao === "comprado" ? "lojista-vender-comprado" : `${perfil}-${operacao}`;

interface Textos { nome: string; escolha: string; valores: { titulo: string; texto: string }; botao: string; recebe: string[] }

export const PERCURSOS: Record<Percurso, Textos> = {
  "particular-comprar": {
    nome: "Comprar, como particular", escolha: "Encontrei um carro e quero saber se o preço é bom.",
    valores: { titulo: "Quanto lhe pedem por ele?", texto: "Com o preço pedido dizemos se é bom, normal ou caro." }, botao: "Ver se é bom preço",
    recebe: ["Se o preço é bom, normal ou caro", "Quanto está acima ou abaixo do mercado", "Os carros parecidos que estão à venda"],
  },
  "particular-vender": {
    nome: "Vender, como particular", escolha: "Tenho um carro e quero saber por quanto o anunciar.",
    valores: { titulo: "Já tem um preço em mente?", texto: "Se ainda não tem, deixe em branco e avance." }, botao: "Ver quanto vale",
    recebe: ["Por quanto anunciar o carro", "Quanto receber de um particular ou de um stand", "Os carros parecidos que estão à venda"],
  },
  "lojista-comprar": {
    nome: "Comprar, como profissional", escolha: "Quero saber até quanto posso pagar para ter lucro.",
    valores: { titulo: "Quanto quer ganhar com este carro?", texto: "Partimos do preço do mercado e tiramos o lucro, as despesas e o IVA." }, botao: "Ver até quanto pagar",
    recebe: ["O preço máximo a pagar", "O lucro ao preço que lhe pedem", "As contas linha a linha, com IVA"],
  },
  "lojista-vender": {
    nome: "Vender, como profissional", escolha: "Quero saber por quanto anunciar para ter lucro.",
    valores: { titulo: "Quanto quer ganhar com este carro?", texto: "Dizemos por quanto o pode anunciar e até quanto deve pagar por ele." }, botao: "Ver se compensa",
    recebe: ["Por quanto pode anunciar o carro", "O preço máximo a pagar para ter esse lucro", "As contas linha a linha, com IVA"],
  },
  "lojista-vender-comprado": {
    nome: "Vender, como profissional", escolha: "Já tenho o carro e quero saber por quanto o anunciar.",
    valores: { titulo: "Quanto pagou e quanto quer ganhar?", texto: "Dizemos por quanto anunciar e se esse preço cabe no mercado." }, botao: "Ver a quanto anunciar",
    recebe: ["O preço a anunciar para ter esse lucro", "Se esse preço cabe no mercado", "As contas linha a linha, com IVA"],
  },
};
