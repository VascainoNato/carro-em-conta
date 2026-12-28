import { comecarEdicao, lerEdicao, moverColuna, porArrumar, reporColuna, tirarColuna } from "./colunas";
import type { ColunaQuadro } from "@/types/processo.types";

const c = (id: string, mais: Partial<ColunaQuadro> = {}) => ({ id, origem: id, nome: id, ativa: true, total: 0, ...mais }) as ColunaQuadro;
const inicio = () => comecarEdicao({ versao: 1, colunas: [c("consultas"), c("avaliacao", { total: 1 }), c("alteracoes"), c("aprovadas", { total: 2 }), c("proposta"), c("u1", { origem: null, total: 3 }), c("concluidas")] });
const ids = (e: { linhas: { id: string | null }[] }) => e.linhas.map((l) => l.id);

test("a primeira e a última não saem nem mudam de lugar", () => {
  const e = inicio();
  expect([tirarColuna(e, "consultas"), tirarColuna(e, "concluidas"), moverColuna(e, "consultas", 2), moverColuna(e, "u1", 0), moverColuna(e, "u1", 6)]).toEqual([e, e, e, e, e]);
  expect(ids(moverColuna(e, "u1", 1))).toEqual(["consultas", "u1", "avaliacao", "alteracoes", "aprovadas", "proposta", "concluidas"]);
});
test("as da avaliação saem e voltam juntas; as consultas nunca vão para elas", () => {
  const e = tirarColuna(inicio(), "alteracoes");
  expect(ids(e)).toEqual(["consultas", "proposta", "u1", "concluidas"]);
  expect(porArrumar(e).map((x) => [x.id, x.total, x.opcoes.map((o) => o.valor)])).toEqual([["avaliacao", 1, ["", "consultas", "proposta", "u1"]], ["aprovadas", 2, ["", "consultas", "proposta", "u1"]]]);
  expect(porArrumar(tirarColuna(inicio(), "u1"))[0].opcoes.map((o) => o.valor)).toEqual(["", "consultas", "proposta"]);
  expect(ids(reporColuna(e, "aprovadas"))).toEqual(ids(inicio()));
});
test("tirar a coluna escolhida como destino obriga a escolher outra vez", () => {
  const e = { ...tirarColuna(inicio(), "avaliacao"), destinos: { avaliacao: "u1", aprovadas: "consultas" } }, depois = tirarColuna(e, "u1");
  expect(depois.destinos).toEqual({ aprovadas: "consultas" }); expect(Object.keys(lerEdicao(depois).erros).sort()).toEqual(["avaliacao", "u1"]);
  expect(lerEdicao({ ...depois, destinos: { avaliacao: "consultas", aprovadas: "consultas", u1: "proposta" } }).pedido?.colunas.map((x) => x.id)).toEqual(["consultas", "proposta", "concluidas"]);
});
