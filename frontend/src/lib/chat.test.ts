import type { Conversa, Mensagem, Pessoa } from "@/types/chat.types";
import { conversasCom, conversasLidas, juntarMensagem, montarConversa, montarMensagens, recusaDe, tipoDoFicheiro, tirarMensagem } from "./chat";

const AGORA = new Date(2026, 11, 26, 15, 0), HOJE = new Date(2026, 11, 26, 14, 5).toISOString(), ONTEM = new Date(2026, 11, 25, 9, 0).toISOString();
const m = (id: number, autor: string, resto: Partial<Mensagem> = {}): Mensagem => ({ id, conversa: "c", chave: `k${id}`, autor, texto: `t${id}`, criadaEm: HOJE, apagada: false, anexo: null, consulta: null, ...resto });
const c = (resto: Partial<Conversa> = {}): Conversa => ({ id: "c", tipo: "direta", nome: null, participantes: [{ id: "eu", lida: 0 }, { id: "ana", lida: 2 }], porLer: 0, ultima: m(2, "eu"), ...resto });
const p = (id: string, nome: string, suspensa = false): Pessoa => ({ id, nome, funcao: "vendedor", suspensa, ligada: true });
const PESSOAS = [p("eu", "Rui Costa"), p("ana", "Ana Maria Silva"), p("ze", "Zé Lima"), p("fora", "Ex Colega", true)];

test("uma mensagem repetida não aparece duas vezes, e as trocadas ficam por ordem", () => {
  const paginas = [{ mensagens: [m(5, "ana"), m(3, "eu")], haMais: true }, { mensagens: [m(1, "eu")], haMais: false }];
  expect(juntarMensagem(paginas, m(5, "ana"))[0].mensagens).toHaveLength(2);
  expect(juntarMensagem(paginas, m(4, "ana"))[0].mensagens.map((x) => x.id)).toEqual([5, 4, 3]);
  expect(tirarMensagem(paginas, 1)[1].mensagens[0]).toMatchObject({ apagada: true, texto: "" });
});
test("conta as mensagens por ler só dos outros, e uma só vez", () => {
  const uma = conversasCom([c()], m(3, "ana"), "eu");
  expect(uma[0]).toMatchObject({ porLer: 1, ultima: { id: 3 } });
  expect(conversasCom(uma, m(3, "ana"), "eu")[0].porLer).toBe(1);
  expect(conversasCom(uma, m(4, "eu"), "eu")[0].porLer).toBe(1);
  expect(conversasLidas(uma, "c", "eu", 3, "eu")[0].porLer).toBe(0);
  expect(conversasLidas(uma, "c", "ana", 3, "eu")[0].porLer).toBe(1);
});
test("mostra o visto só quando todos os que têm acesso leram", () => {
  const paginas = [{ mensagens: [m(3, "eu"), m(2, "eu"), m(1, "ana", { criadaEm: ONTEM })], haMais: false }];
  const ver = (conversa: Conversa) => montarMensagens(paginas, conversa, PESSOAS, "eu", AGORA, (id) => id);
  expect(ver(c()).map((x) => [x.dia, x.lida])).toEqual([["Ontem", false], ["Hoje", true], [null, false]]);
  const grupo = c({ tipo: "grupo", participantes: [{ id: "eu", lida: 3 }, { id: "ana", lida: 3 }, { id: "fora", lida: 0 }] });
  expect(ver(grupo).at(-1)?.lida).toBe(true);
  expect([ver(grupo)[0].autor?.nome, ver(grupo).map((x) => x.seguida)]).toEqual(["Ana Maria Silva", [false, false, true]]);
  expect(ver({ ...grupo, participantes: [...grupo.participantes, { id: "ze", lida: 0 }] }).at(-1)?.lida).toBe(false);
});
test("resume cada conversa", () => {
  expect(montarConversa(c(), PESSOAS, "eu", AGORA)).toMatchObject({ nome: "Ana Maria Silva", iniciais: "AS", resumo: "Eu: t2", quando: "14:05", ligada: true });
  expect(montarConversa(c({ tipo: "geral", ultima: m(2, "ana", { apagada: true }) }), PESSOAS, "eu", AGORA)).toMatchObject({ nome: "Toda a loja", resumo: "Ana: Mensagem eliminada" });
});
test("recusa ficheiros que a API não aceita, antes de os enviar", () => {
  expect(tipoDoFicheiro({ type: "application/pdf", name: "a.pdf" })).toBe("documento");
  expect(tipoDoFicheiro({ type: "image/svg+xml", name: "a.svg" })).toBeNull();
  expect(tipoDoFicheiro({ type: "", name: "contas.xlsm" })).toBeNull();
  expect(recusaDe("video", 51 * 1024 * 1024)).toMatch("50 MB");
  expect(recusaDe("video", 50 * 1024 * 1024)).toBeNull();
});
test("de uma consulta cancelada só se diz que o está", () => {
  const cancelada = m(3, "ana", { texto: "", consulta: { id: "q", resumo: null } });
  expect(montarConversa(c({ ultima: cancelada }), PESSOAS, "eu", AGORA).resumo).toBe("Consulta cancelada");
  expect(montarMensagens([{ mensagens: [cancelada], haMais: false }], c(), PESSOAS, "eu", AGORA, (id) => id)[0]).toMatchObject({ consulta: null, consultaCancelada: true });
});
