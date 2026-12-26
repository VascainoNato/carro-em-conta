import { z } from 'zod';
import { nifValido } from '../hooks/conta.hook.ts';
import { erroDaSenha } from '../hooks/senha.hook.ts';

const texto = (min: number, max: number, mensagem: string) => z.string(mensagem).trim().min(min, mensagem).max(max, `Use até ${max} caracteres.`);
const email = z.string('Escreva o email.').trim().toLowerCase().max(254).pipe(z.email('Escreva o email completo, por exemplo nome@exemplo.pt.'));
const nome = texto(2, 80, 'Escreva o seu nome.');
const codigoPostal = z.string('Escreva o código postal.').trim().regex(/^\d{4}-\d{3}$/, 'Escreva o código postal completo, por exemplo 1000-001.');
const nif = z.string('Escreva o NIF.').transform(s => s.replace(/\s/g, '')).refine(nifValido, 'O NIF não é válido. Confirme os 9 algarismos.');
const morada = z.object({
  rua: texto(3, 120, 'Escreva a rua e o número.'),
  codigoPostal,
  localidade: texto(2, 60, 'Escreva a localidade.'),
  concelho: z.string('Escolha o concelho.').regex(/^\d{4}$/, 'Escolha o concelho.'),
});

/** Com um máximo, para ninguém ocupar o servidor com textos enormes. */
const senhaEscrita = z.string('Escreva a palavra-passe.').min(1, 'Escreva a palavra-passe.').max(128, 'Use até 128 caracteres.');
/** Corre também com outros campos errados, para a pessoa ver tudo de uma vez. */
export const comSenhaForte = <T extends z.ZodObject<{ nome: typeof nome; senha: typeof senhaEscrita }>>(esquema: T) => esquema.superRefine((c, ctx) => {
  const v = (c ?? {}) as { nome?: unknown; senha?: unknown };
  if (typeof v.senha !== 'string' || !v.senha) return;
  const message = erroDaSenha(v.senha, typeof v.nome === 'string' ? v.nome : '');
  if (message) ctx.addIssue({ code: 'custom', path: ['senha'], message });
}, { when: () => true });
export const camposConta = z.object({ email, nome, senha: senhaEscrita, morada, aceitaTermos: z.literal(true, 'Tem de aceitar os termos para criar conta.') });
export const contaSchema = comSenhaForte(camposConta);
export const entrarComSenhaSchema = z.object({ email, senha: senhaEscrita });
/** As regras dependem do nome da conta: confirmam-se no serviço. */
export const senhaSchema = z.object({ senha: senhaEscrita, atual: senhaEscrita.optional() });
export const alterarContaSchema = z.object({ nome: nome.optional(), morada: morada.optional() })
  .refine(c => c.nome !== undefined || c.morada !== undefined, 'Indique o que quer alterar.');
const particular = { tipo: z.literal('particular') };
const lojista = { tipo: z.literal('lojista'), nomeStand: texto(2, 100, 'Escreva o nome do stand.'), nif };
export const tipoSchema = z.discriminatedUnion('tipo', [z.object({ ...particular, fecharLoja: z.literal(true).optional() }), z.object(lojista)], 'Escolha particular ou lojista.');
export const apagarContaSchema = z.object({ fecharLoja: z.enum(['sim', 'nao']).default('nao') });
export const codigoPostalSchema = z.object({ codigo: codigoPostal });
export const disponibilidadeSchema = z.object({ email, nif: nif.optional() });
export const codigoSchema = z.object({ email });
export const sessaoSchema = z.object({
  entradaId: z.uuid('Peça um código novo.'),
  codigo: z.string('Escreva o código.').transform(s => s.replace(/\s/g, '')).pipe(z.string().regex(/^\d{6}$/, 'O código tem 6 algarismos.')),
});

const pedidoRecuperacao = z.object({
  emailConta: email, emailNovo: email, nome, codigoPostal,
  motivo: z.enum(['sem-acesso', 'mudou-emprego', 'email-errado', 'conta-usada', 'outro'], 'Escolha o motivo.'),
  criada: z.enum(['menos-1-mes', '1-a-6-meses', 'mais-6-meses', 'nao-sei'], 'Escolha quando criou a conta.'),
  mensagem: texto(20, 1000, 'Conte um pouco mais: entre 20 e 1000 caracteres.'),
});
export const recuperacaoSchema = z.discriminatedUnion('tipo', [pedidoRecuperacao.extend(particular), pedidoRecuperacao.extend(lojista)], 'Escolha particular ou lojista.')
  .refine(p => p.emailNovo !== p.emailConta, { path: ['emailNovo'], error: 'Escreva um email diferente do da conta.' });
