import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { SENHA_MINIMO } from '../config/conta.ts';

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** As partes do nome que contam. "de" ou "dos" não dizem quem é a pessoa. */
const partes = (nome: string) => simples(nome).split(/[^\p{L}\p{N}]+/u).filter(p => p.length > 2 && !['dos', 'das'].includes(p));
export const temNome = (senha: string, nome: string) => partes(nome).some(p => simples(senha).includes(p));

/** As regras de uma palavra-passe, pela ordem em que se mostram. O site tem as mesmas em frontend/src/lib/senha.ts. */
const REGRAS: { falha: (senha: string, nome: string) => boolean; mensagem: string }[] = [
  { falha: s => s.length < SENHA_MINIMO, mensagem: `Use pelo menos ${SENHA_MINIMO} caracteres.` },
  { falha: s => !/\p{Lu}/u.test(s), mensagem: 'Junte pelo menos uma letra maiúscula.' },
  { falha: s => !/\d/.test(s), mensagem: 'Junte pelo menos um número.' },
  { falha: s => !/[^\p{L}\p{M}\p{N}\s]/u.test(s), mensagem: 'Junte pelo menos um caracter especial, por exemplo ! ou #.' },
  { falha: temNome, mensagem: 'Não use o seu nome na palavra-passe.' },
];
/** O que falta à palavra-passe, ou undefined se servir. */
export const erroDaSenha = (senha: string, nome: string) => REGRAS.find(r => r.falha(senha, nome))?.mensagem;

const FORCA = { N: 2 ** 15, r: 8, p: 3 }, TAMANHO = 32;
const derivar = (senha: string, sal: Buffer, o: ScryptOptions) => new Promise<Buffer>((ok, falhou) => {
  // A mesma palavra-passe pode chegar escrita de duas formas, conforme o teclado: "é" ou "e" com acento à parte.
  scrypt(senha.normalize('NFKC'), sal, TAMANHO, { ...o, maxmem: 128 * 1024 * 1024 }, (e, chave) => (e ? falhou(e) : ok(chave)));
});

/** Só se guarda isto. A força vai junto, para se poder aumentar sem estragar as que já existem. */
export async function hashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16), { N, r, p } = FORCA;
  return ['scrypt', N, r, p, sal.toString('base64url'), (await derivar(senha, sal, FORCA)).toString('base64url')].join('$');
}

/** Sem conta ou sem palavra-passe, faz o mesmo trabalho e responde que não: a demora não diz quem tem conta. */
export async function confereSenha(senha: string, hash: string | null | undefined): Promise<boolean> {
  const [, N, r, p, sal, certa] = hash ? hash.split('$') : ['', FORCA.N, FORCA.r, FORCA.p, 'c2VtLWNvbnRh', ''];
  const chave = await derivar(senha, Buffer.from(String(sal), 'base64url'), { N: Number(N), r: Number(r), p: Number(p) });
  const esperada = Buffer.from(String(certa), 'base64url');
  return esperada.length === chave.length && timingSafeEqual(esperada, chave);
}
