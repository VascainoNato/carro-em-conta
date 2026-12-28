import { capitalizar, comAno, formatarData, formatarKm, formatarValor, nomeModelo } from "./formatar";
import type { PropostaPublica, VistaProposta } from "@/types/proposta.types";

/** A proposta como o cliente a lê. É a loja que compra ou vende: o site só a mostra. */
export function montarProposta(p: PropostaPublica): VistaProposta {
  const { carro: c } = p, compra = p.operacao === "comprar", carro = comAno(nomeModelo(c), c), ate = formatarData(p.validaAte), assunto = encodeURIComponent(`Proposta: ${carro}`);
  return {
    titulo: compra ? "Proposta para comprar o seu carro" : "Proposta de venda", saudacao: `Para ${p.cliente}`, carro, tema: p.operacao,
    dados: [["Marca", c.marca], ["Modelo", c.modelo && capitalizar(c.modelo)], ["Ano", c.ano && String(c.ano)], ["Quilómetros", c.km !== null && formatarKm(c.km)], ["Combustível", c.combustivel && capitalizar(c.combustivel)], ["Caixa", c.caixa && capitalizar(c.caixa)]]
      .flatMap(([rotulo, valor]) => (valor ? [{ rotulo: String(rotulo), valor: String(valor) }] : [])),
    rotuloPreco: compra ? "Valor proposto pelo seu carro" : "Preço proposto", preco: formatarValor(p.preco), validade: p.expirada ? `A validade terminou a ${ate}` : `Válida até ${ate}`, expirada: p.expirada, mensagem: p.mensagem,
    loja: p.loja, vendedor: p.vendedor, contacto: p.contacto, responder: `mailto:${p.contacto}?subject=${assunto}`, feitaEm: p.criadaEm,
    nota: `Esta proposta é da responsabilidade da loja ${p.loja}. O TabelAuto só a apresenta e não participa no negócio.`,
  };
}
