/** Na montra passam os carros de quem vende e de quem compra. Ao escrever, fica o carro da pessoa; com o email completo acendem-se as luzes. Enquanto falta o código, o portão está fechado; com ele certo, o carro sai. */
export type EstadoGaragem = "montra" | "a-escrever" | "pronta" | "fechada" | "partiu";

/** Cada passo do registo prepara o carro um pouco mais. Com o código certo, fica pronto para vender. */
export type Preparacao = "sujo" | "lavar" | "polir" | "foto" | "pronto";

export type Periodo = "dia" | "crepusculo" | "noite";
