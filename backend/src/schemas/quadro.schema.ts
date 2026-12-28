import { z } from 'zod';
import { COLUNAS_MAXIMO, NOME_COLUNA_MAXIMO } from '../config/processos.ts';
import { COLUNAS } from '../types/processo.types.ts';

/** A chave de uma coluna de origem, ou o id de uma da loja. */
export const colunaSchema = z.union([z.enum(COLUNAS), z.uuid()], 'Coluna desconhecida.');
export const quadroLojaSchema = z.object({
  versao: z.number().int().min(0),
  colunas: z.array(z.object({
    id: colunaSchema.nullable().default(null),
    nome: z.string('Escreva o nome da coluna.').trim().min(1, 'Escreva o nome da coluna.').max(NOME_COLUNA_MAXIMO, `Use até ${NOME_COLUNA_MAXIMO} caracteres.`),
  })).min(2).max(COLUNAS_MAXIMO, `O quadro pode ter até ${COLUNAS_MAXIMO} colunas.`),
  destinos: z.record(z.string(), colunaSchema).default({}),
}).superRefine(({ colunas }, ctx) => {
  const vistos = new Set<string>(), ids = colunas.map(c => c.id).filter(Boolean);
  colunas.forEach((c, i) => {
    const nome = c.nome.toLocaleLowerCase('pt');
    if (vistos.has(nome)) ctx.addIssue({ code: 'custom', path: ['colunas', i, 'nome'], message: 'Já há uma coluna com este nome.' });
    vistos.add(nome);
  });
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', path: ['colunas'], message: 'Há uma coluna repetida.' });
  if (colunas[0]?.id !== 'consultas' || colunas.at(-1)?.id !== 'concluidas') ctx.addIssue({ code: 'custom', path: ['colunas'], message: 'A primeira e a última coluna ficam sempre no mesmo lugar.' });
  const daAvaliacao = ['avaliacao', 'alteracoes', 'aprovadas'].filter(c => ids.includes(c)).length;
  if (daAvaliacao !== 0 && daAvaliacao !== 3) ctx.addIssue({ code: 'custom', path: ['colunas'], message: 'As três colunas da avaliação do gerente só saem ou voltam juntas.' });
});
