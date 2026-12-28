import type { Desempenho } from "@/types/desempenho.types";
import { montarDesempenho, textoDuracao } from "./desempenho";

const M = { total: 0, negocios: 0, foraDasContas: 0 };
const D: Desempenho = {
  totais: { consultas: 5, pedidas: 1, aprovadas: 1, corrigidas: 1, alteracoes: 0, recusadas: 0, feitos: 3, perdidos: 1, taxa: 75, compras: { numero: 2, valor: 17500 }, vendas: { numero: 1, valor: 11690 }, margemVendas: { total: 2500, negocios: 1, foraDasContas: 0 }, margemPrevista: { total: 1451, negocios: 1, foraDasContas: 1 }, resposta: 30 },
  passo: "dia", serie: [{ inicio: "2026-12-27", consultas: 2, feitos: 0 }, { inicio: "2026-12-28", consultas: 3, feitos: 3 }],
  pessoas: [{ id: "r", nome: "Rita", consultas: 2, feitos: 2, perdidos: 0, taxa: 100, margemVendas: 2500 }, { id: "g", nome: "Gil", consultas: 0, feitos: 0, perdidos: 0, taxa: null, margemVendas: 0 }],
  estados: [{ estado: "feito", total: 3 }, { estado: "consulta", total: 1 }], motivos: [{ motivo: "preco", total: 1 }],
};
test("durações", () => { expect([0, 45, 60, 200, 3000].map(textoDuracao)).toEqual(["1 min", "45 min", "1 h", "3 h 20 min", "2 dias"]); });
test("diz quantos negócios ficaram fora do lucro, e só mostra as contagens com números inteiros", () => {
  const v = montarDesempenho(D);
  expect(v.negocios.find((n) => n.id === "prevista")!.detalhe).toBe("1 negócio sem dados para a conta");
  expect(v.linha!.eixo.map((e) => e.rotulo)).toEqual(["0", "1", "2", "3"]); expect(v.linha!.ultimo.detalhe).toBe("3 negócios feitos");
  // Pela ordem do percurso, e não pelo tamanho.
  expect(v.estados.map((e) => [e.rotulo, e.valor])).toEqual([["Só consulta", "1"], ["Negócio feito", "3"]]);
  expect(v.estados.map((e) => e.parte)).toEqual(["25%", "75%"]);
  expect([v.mostradores.taxa.graus, v.mostradores.taxa.acesas, v.mostradores.resposta.graus, v.mostradores.resposta.acesas]).toEqual([45, 3, -60, 1]);
  expect(v.vendedores.map((b) => b.rotulo)).toEqual(["Rita"]); expect(v.pessoas[1].dados.find((d) => d.rotulo === "Sucesso")!.valor).toBe("–");
});
test("sem dados, não inventa um zero", () => {
  const v = montarDesempenho({ ...D, totais: { ...D.totais, taxa: null, resposta: null, margemVendas: M, margemPrevista: M }, estados: [], motivos: [], pessoas: [] });
  expect([v.mostradores.taxa.graus, v.mostradores.resposta.acesas]).toEqual([-90, 0]);
  expect([v.gerais[2].valor, v.gerais[3].valor, v.negocios[2].valor, v.nota]).toEqual(["Sem dados", "Sem dados", "Sem dados", null]);
});
