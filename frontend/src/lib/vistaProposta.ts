import { capitalizar, comAno, formatarData, formatarKm, formatarValor, nomeModelo } from "./formatar";
import { precoDaProposta } from "./preco";
import type { PropostaPublica, VistaProposta } from "@/types/proposta.types";

/** De um valor ao outro, com o carro a meio: a mesma estrada dos relatórios. */
const montarRegua = ({ precoDe: de, preco: ate, loja }: PropostaPublica) => (de === null ? null : {
  marcas: [{ id: "de", rotulo: "Desde", valor: formatarValor(de), x: 0 }, { id: "ate", rotulo: "Até", valor: formatarValor(ate), x: 100 }], carro: { rotulo: "Meio do intervalo", valor: formatarValor(Math.round((de + ate) / 2)), x: 50 },
  legenda: `A loja ${loja} propõe um preço entre estes dois valores. O preço final combina-se com ela.`,
});

/** A proposta como o cliente a lê. É a loja que compra ou vende: o site só a mostra. */
export function montarProposta(p: PropostaPublica): VistaProposta {
  const { carro: c } = p, compra = p.operacao === "comprar", carro = comAno(nomeModelo(c), c), ate = formatarData(p.validaAte), assunto = encodeURIComponent(`Proposta: ${carro}`);
  return {
    titulo: compra ? "Proposta para comprar o seu veículo" : "Proposta de venda", saudacao: `Para ${p.cliente}`, carro, tema: p.operacao,
    dados: [["Marca", c.marca], ["Modelo", c.modelo && capitalizar(c.modelo)], ["Ano", c.ano && String(c.ano)], ["Quilómetros", c.km !== null && formatarKm(c.km)], ["Combustível", c.combustivel && capitalizar(c.combustivel)], ["Caixa", c.caixa && capitalizar(c.caixa)]]
      .flatMap(([rotulo, valor]) => (valor ? [{ rotulo: String(rotulo), valor: String(valor) }] : [])),
    rotuloPreco: compra ? "Valor proposto pelo seu veículo" : "Preço proposto", preco: precoDaProposta(p), regua: montarRegua(p), validade: p.expirada ? `A validade terminou a ${ate}` : `Válida até ${ate}`, expirada: p.expirada, mensagem: p.mensagem,
    loja: p.loja, vendedor: p.vendedor === p.loja ? null : p.vendedor, contacto: p.contacto, responder: `mailto:${p.contacto}?subject=${assunto}`, pedido: p.pedido, feitaEm: p.criadaEm,
    nota: `Esta proposta é da responsabilidade da loja ${p.loja}. O TabelAuto só a apresenta e não participa no negócio.`,
  };
}
