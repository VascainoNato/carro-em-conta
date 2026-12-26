import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { PERMISSOES } from '../config/permissoes.ts';
import type { Conta } from '../types/conta.types.ts';

/** Confere o dígito de controlo. Não prova a quem pertence o NIF. */
export function nifValido(nif: string): boolean {
  if (!/^[1-9]\d{8}$/.test(nif)) return false;
  const soma = [...nif.slice(0, 8)].reduce((s, d, i) => s + Number(d) * (9 - i), 0);
  const resto = soma % 11;
  return Number(nif[8]) === (resto < 2 ? 0 : 11 - resto);
}

export const novoCodigo = () => String(randomInt(1_000_000)).padStart(6, '0');
/** Um código de 6 algarismos adivinha-se num instante a partir de um hash simples: precisa do segredo. */
export const hashCodigo = (segredo: string, email: string, codigo: string) => createHmac('sha256', segredo).update(`${email}:${codigo}`).digest('hex');
export const iguais = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const novoToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Linha do banco -> o que a API devolve. */
export const tratarConta = (l: any): Conta => ({
  id: l.id, email: l.email, nome: l.nome, tipo: l.tipo,
  morada: { rua: l.rua, codigoPostal: l.codigo_postal, localidade: l.localidade, concelho: { codigo: l.concelho_codigo, nome: l.concelho, distrito: l.distrito } },
  stand: l.tipo === 'lojista' ? { nome: l.nome_stand, nif: l.nif, verificado: l.lojista_verificado_em !== null } : null,
  loja: l.loja_id ? { id: l.loja_id, nome: l.loja_nome } : null,
  permissoes: PERMISSOES[l.tipo as Conta['tipo']],
  temSenha: l.senha_hash !== null,
  criadaEm: new Date(l.criada_em).toISOString(),
});
