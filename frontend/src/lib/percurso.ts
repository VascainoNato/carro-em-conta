import type { CarroEscolhido, Etapa, Passo, PassoAnuncio, PassoCalculadora, PassoComparar, Percurso, PercursoTextos, Situacao } from "@/types/percurso.types";
import type { Operacao, Perfil } from "@/types/simulacao.types";

const NOMES: Record<Passo, string> = { objetivo: "Objetivo", perfil: "Perfil", carro: "O veículo", valores: "Valores", resultado: "Resultado" };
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

export const etapasComparar = (atual: PassoComparar) => marcarPassos([{ id: "modelos", nome: "Os veículos", href: "/comparar" }, { id: "resultado", nome: "Comparação" }], atual);
export const etapasAnuncio = (atual: PassoAnuncio) => marcarPassos([{ id: "link", nome: "O anúncio", href: "/comparar?ver=anuncio" }, { id: "carro", nome: "O veículo" }, { id: "resultado", nome: "Resultado" }], atual);
export const etapasCalculadora = (atual: PassoCalculadora) => marcarPassos([{ id: "carro", nome: "O veículo", href: "/avancado" }, { id: "contas", nome: "As contas" }], atual);

/** Com sessão, o objetivo escolhe-se no menu e o perfil é o da conta: começa logo no carro. */
export function montarEtapas(atual: Passo, operacao?: Operacao, perfil?: Perfil, comSessao = false): Etapa[] {
  const hrefs: Partial<Record<Passo, string>> = { objetivo: "/", perfil: `/${operacao}`, ...(operacao && perfil && { carro: caminhoDe(operacao, perfil), valores: `${caminhoDe(operacao, perfil)}?passo=valores` }) };
  return marcarPassos((comSessao ? ORDEM.slice(2) : ORDEM).map((id) => ({ id, nome: NOMES[id], href: hrefs[id] })), atual);
}

/** A situação só muda o percurso do lojista que vende. */
export const percursoDe = (operacao: Operacao, perfil: Perfil, situacao: Situacao): Percurso =>
  perfil === "lojista" && operacao === "vender" && situacao === "comprado" ? "lojista-vender-comprado" : `${perfil}-${operacao}`;

/** Quem compra sem querer lucro faz as contas do particular, mesmo que a conta seja de um profissional. */
export const semLucro = (operacao: Operacao, perfil: Perfil, comLucro: boolean) => perfil === "lojista" && operacao === "comprar" && !comLucro;

interface Textos { nome: string; escolha: string; valores: { titulo: string; texto: string }; botao: string; recebe: string[] }

const COMPRAR: Textos = {
  nome: "Comprar, como particular", escolha: "Encontrei um veículo e quero saber se o preço é bom.",
  valores: { titulo: "Qual é o preço pedido?", texto: "Com ele dizemos se é bom, normal ou caro. Se não o sabe, mostramos o preço de mercado." }, botao: "Ver se é bom preço",
  recebe: ["Se o preço é bom, normal ou caro", "Quanto está acima ou abaixo do mercado", "Os veículos semelhantes que estão à venda"],
};

/** O que muda no ecrã de quem quer comprar e não sabe o preço. */
export const COMPRAR_SEM_PRECO: Pick<Textos, "botao" | "recebe"> = {
  botao: "Ver o preço de mercado",
  recebe: ["O preço de mercado", "Até quanto é bom preço e a partir de quanto é caro", "Os veículos semelhantes que estão à venda"],
};

export const PERCURSOS: Record<PercursoTextos, Textos> = {
  "particular-comprar": COMPRAR,
  "lojista-comprar-proprio": { ...COMPRAR, nome: "Comprar, para uso próprio" },
  "particular-vender": {
    nome: "Vender, como particular", escolha: "Tenho um veículo e quero saber por quanto o anunciar.",
    valores: { titulo: "Já tem um preço em mente?", texto: "Se ainda não tem, escolha “Não sei” e mostramos quanto vale." }, botao: "Ver quanto vale",
    recebe: ["Por quanto anunciar o veículo", "Quanto receber de um particular ou de um stand", "Os veículos semelhantes que estão à venda"],
  },
  "lojista-comprar": {
    nome: "Comprar, como profissional", escolha: "Quero saber até quanto posso pagar para ter lucro.",
    valores: { titulo: "Quanto quer ganhar com este veículo?", texto: "Partimos do preço de mercado e descontamos o lucro, as despesas e o IVA." }, botao: "Ver até quanto pagar",
    recebe: ["O preço máximo a pagar", "O lucro ao preço pedido", "O cálculo detalhado, com IVA"],
  },
  "lojista-vender": {
    nome: "Vender, como profissional", escolha: "Quero saber por quanto anunciar para ter lucro.",
    valores: { titulo: "Quanto quer ganhar com este veículo?", texto: "Dizemos por quanto o pode anunciar e até quanto deve pagar por ele." }, botao: "Ver se compensa",
    recebe: ["Por quanto pode anunciar o veículo", "O preço máximo a pagar para ter esse lucro", "O cálculo detalhado, com IVA"],
  },
  "lojista-vender-comprado": {
    nome: "Vender, como profissional", escolha: "Já tenho o veículo e quero saber por quanto o anunciar.",
    valores: { titulo: "Quanto pagou e quanto quer ganhar?", texto: "Dizemos por quanto anunciar e se esse preço é adequado ao mercado." }, botao: "Ver por quanto anunciar",
    recebe: ["O preço a anunciar para ter esse lucro", "Se esse preço é adequado ao mercado", "O cálculo detalhado, com IVA"],
  },
};
