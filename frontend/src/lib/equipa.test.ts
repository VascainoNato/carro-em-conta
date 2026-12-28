import { linhaDaPessoa, linhaDoConvite, montarEquipa } from "./equipa";

const pessoa = (id: string, nome: string, consultas = 0, resto = {}) => linhaDaPessoa({ id, nome, email: `${id}@exemplo.pt`, funcao: "vendedor", suspenso: false, desde: `2026-01-${String(consultas + 1).padStart(2, "0")}T00:00:00Z`, consultas, limiteCompra: null, ...resto });
const EQUIPA = [
  linhaDoConvite({ id: "c1", email: "aa@exemplo.pt", funcao: "vendedor", enviadoEm: "2026-12-26T10:00:00Z", expiraEm: "2027-01-02T10:00:00Z", expirado: false }, new Date("2026-12-26T12:00:00Z")),
  pessoa("ze", "Zé Lima", 9), pessoa("rui", "Rui Dono", 2, { funcao: "lojista" }), pessoa("ana", "Ána Silva", 5, { suspenso: true }),
];
const VISTA = { procura: "", filtro: "todos" as const, ordem: null, pagina: 1, porPagina: 10 };
const ids = (v: Partial<Parameters<typeof montarEquipa>[1]>, lista = EQUIPA) => montarEquipa(lista, { ...VISTA, ...v }).linhas.map((l) => l.id);

test("primeiro o responsável, depois a equipa por nome e no fim os convites; as colunas mudam a ordem", () => {
  expect(ids({})).toEqual(["rui", "ana", "ze", "c1"]);
  expect(ids({ ordem: { por: "consultas", desce: true } })).toEqual(["ze", "ana", "rui", "c1"]);
  expect(ids({ ordem: { por: "desde", desce: false } })[0]).toBe("rui");
});
test("procura no nome e no email, sem acentos, e conta cada estado", () => {
  expect(ids({ procura: "ana" })).toEqual(["ana"]);
  expect(ids({ procura: "ZE@" })).toEqual(["ze"]);
  expect(ids({ filtro: "convidado" })).toEqual(["c1"]);
  expect(montarEquipa(EQUIPA, VISTA).contagens).toEqual({ todos: 4, ativo: 2, convidado: 1, suspenso: 1 });
});
test("uma equipa grande passa para outras páginas, e uma página que deixou de existir volta à última", () => {
  const muitos = Array.from({ length: 21 }, (_, i) => pessoa(`p${i}`, `Pessoa ${String(i).padStart(2, "0")}`));
  expect(ids({ pagina: 1 }, muitos)).toHaveLength(10);
  expect(montarEquipa(muitos, { ...VISTA, pagina: 9 })).toMatchObject({ pagina: 3, paginas: 3, total: 21, linhas: [{ id: "p20" }] });
});
