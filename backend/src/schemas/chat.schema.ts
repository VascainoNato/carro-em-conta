import { z } from 'zod';
import { TEXTO_MAXIMO } from '../config/chat.ts';

const id = (mensagem: string) => z.uuid(mensagem);
const texto = z.string().trim().max(TEXTO_MAXIMO, `Use até ${TEXTO_MAXIMO} caracteres.`);
const chave = z.uuid('Tente enviar novamente.');

export const conversaIdSchema = z.object({ id: id('Esta conversa não existe.') });
export const mensagemIdSchema = z.object({ id: z.coerce.number('Esta mensagem não existe.').int().positive() });
export const anexoIdSchema = z.object({ id: id('Este ficheiro não existe.') });
/** "aberta" vem sempre na resposta, mesmo que seja antiga. */
export const conversasSchema = z.object({ quantas: z.coerce.number().int().min(1).max(1000).default(30), aberta: z.uuid().optional().catch(undefined) });
export const paginaSchema = z.object({ antes: z.coerce.number().int().positive().optional() });
export const diretaSchema = z.object({ pessoa: id('Escolha uma pessoa.') });
export const grupoSchema = z.object({
  nome: z.string('Indique o nome do grupo.').trim().min(2, 'Indique o nome do grupo.').max(60, 'Use até 60 caracteres.'),
  pessoas: z.array(z.uuid()).min(1, 'Escolha pelo menos uma pessoa.').max(100),
});
export const mensagemSchema = z.object({ chave, texto: texto.default(''), anexo: z.uuid().optional() })
  .refine(m => m.texto !== '' || m.anexo !== undefined, { path: ['texto'], error: 'Escreva uma mensagem.' });
export const partilharSchema = z.object({ chave, consulta: id('Consulta desconhecida.'), texto: texto.default(''), comContas: z.boolean().default(true) });
export const lidaSchema = z.object({ ate: z.number().int().positive() });
export const anexoSchema = z.object({ tipo: z.enum(['imagem', 'audio', 'video', 'documento'], 'Este tipo de ficheiro não é aceite.'), nome: z.string().max(300).default(''), /** Obrigatória para um particular. */ conversa: z.uuid().optional() });
