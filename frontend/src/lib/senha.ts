import { z } from "zod";
import { simples } from "./texto";

const MINIMO = 8;
/** As partes do nome que contam. "de" ou "dos" não dizem quem é a pessoa. */
const partes = (nome: string) => simples(nome).split(/[^\p{L}\p{N}]+/u).filter((p) => p.length > 2 && !["dos", "das"].includes(p));

/** As mesmas regras da API (backend/src/hooks/senha.hook.ts), que é quem decide. Aqui servem para avisar enquanto se escreve. */
const REGRAS: { texto: string; mensagem: string; cumpre: (senha: string, nome: string) => boolean }[] = [
  { texto: `${MINIMO} caracteres ou mais`, mensagem: `Use pelo menos ${MINIMO} caracteres.`, cumpre: (s) => s.length >= MINIMO },
  { texto: "Uma letra maiúscula", mensagem: "Junte pelo menos uma letra maiúscula.", cumpre: (s) => /\p{Lu}/u.test(s) },
  { texto: "Um número", mensagem: "Junte pelo menos um número.", cumpre: (s) => /\d/.test(s) },
  { texto: "Um caracter especial (! ou #)", mensagem: "Junte pelo menos um caracter especial, por exemplo ! ou #.", cumpre: (s) => /[^\p{L}\p{M}\p{N}\s]/u.test(s) },
  { texto: "Sem o seu nome", mensagem: "Não use o seu nome na palavra-passe.", cumpre: (s, nome) => !partes(nome).some((p) => simples(s).includes(p)) },
];

export interface Requisito { texto: string; certo: boolean }
/** A lista por baixo do campo. Com ele vazio, ainda nada está cumprido. */
export const requisitosDe = (senha: string, nome: string): Requisito[] => REGRAS.map((r) => ({ texto: r.texto, certo: senha !== "" && r.cumpre(senha, nome) }));

/** A palavra-passe nova, escrita duas vezes. */
export const SENHA_NOVA = z.object({ nome: z.string(), senha: z.string(), confirmar: z.string() }).superRefine(({ nome, senha, confirmar }, ctx) => {
  const aviso = (campo: string, message: string) => ctx.addIssue({ code: "custom", path: [campo], message });
  const falta = REGRAS.find((r) => !r.cumpre(senha, nome));
  if (!senha) aviso("senha", "Escreva a palavra-passe.");
  else if (falta) aviso("senha", falta.mensagem);
  if (!confirmar) aviso("confirmar", "Escreva a palavra-passe outra vez.");
  else if (confirmar !== senha) aviso("confirmar", "As duas palavras-passe não são iguais.");
});
