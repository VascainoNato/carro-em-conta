import type { Notificacao } from "@/types/notificacao.types";
import { montarAviso } from "./notificacoes";

const agora = new Date("2026-12-30T12:00:00Z");
const aviso = (tipo: string, dados: object) => montarAviso({ id: "1", tipo, dados, pessoa: null, loja: null, lida: false, criadaEm: agora.toISOString() } as unknown as Notificacao, agora);
const enviada = (stands: number, zonas: string[] | null) => aviso("solicitacao-enviada", { solicitacao: "s1", stands, zonas, carro: "Renault Clio de 2019" });
const nova = (nome: string | null) => aviso("solicitacao-nova", { solicitacao: "s1", nome, concelho: "Ovar", operacao: "comprar", carro: "Renault Clio de 2019", prazo: null });

test("o particular lê quantos stands foram avisados e de onde", () => {
  expect(enviada(12, ["Aveiro", "Porto"])).toMatchObject({ titulo: "Stands avisados", texto: "Avisámos 12 stands de Aveiro e Porto sobre o seu pedido: Renault Clio de 2019. Quando um responder, avisamos aqui." });
  expect(enviada(1, null).texto).toContain("Avisámos 1 stand de todo o país");
  expect(enviada(30, ["Aveiro", "Porto", "Braga", "Viseu"]).texto).toContain("30 stands de 4 distritos");
});
test("sem stands na zona, di-lo e o pedido fica aberto", () => {
  const { titulo, texto } = enviada(0, ["Beja"]);
  expect(titulo).toBe("Pedido aberto"); expect(texto).toContain("Ainda não há stands de Beja"); expect(texto).not.toContain("Avisámos");
});
test("a loja lê o primeiro nome, o concelho e o que a pessoa quer", () => {
  expect(nova("Ana")).toMatchObject({ titulo: "Solicitação nova", texto: "Ana, de Ovar, iniciou uma solicitação de compra: Renault Clio de 2019.", sinal: "obrigacao" });
  expect(nova(null).texto).toContain("Um particular, de Ovar");
});
