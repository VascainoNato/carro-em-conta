/** O texto sem acentos nem maiúsculas, para comparar o que se escreveu com o que se procura. */
export const simples = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
