import { COLUNAS } from '../types/processo.types.ts';
import type { Acao, Coluna, EstadoNoQuadro } from '../types/processo.types.ts';

interface Transicao { de: EstadoNoQuadro[]; para: EstadoNoQuadro; /** Quem fez a consulta, ou quem pode decidir na loja. */ quem: 'autor' | 'gerente'; /** Só existe se a loja tiver esta coluna. */ precisa?: Coluna }
/** "mover" não está aqui: o destino depende das colunas da loja (ver destinosDe). */
type ComDestino = Exclude<Acao, 'mover'>;
/**
 * Tudo o que se pode fazer a uma consulta na loja. É o único sítio onde isto se decide: o site só mostra o que a API lhe diz.
 * A avaliação do gerente é opcional: de "consulta" pode seguir-se logo para a proposta. Um engano desfaz-se voltando à proposta ou pedindo outra avaliação.
 */
export const TRANSICOES: Record<ComDestino, Transicao> = {
  pedir: { de: ['consulta', 'propria', 'alteracoes', 'recusada'], para: 'avaliacao', quem: 'autor', precisa: 'avaliacao' },
  aprovar: { de: ['avaliacao', 'alteracoes'], para: 'aprovada', quem: 'gerente', precisa: 'avaliacao' },
  devolver: { de: ['avaliacao', 'aprovada'], para: 'alteracoes', quem: 'gerente', precisa: 'avaliacao' },
  aceitar: { de: ['alteracoes'], para: 'aprovada', quem: 'autor', precisa: 'avaliacao' },
  recusar: { de: ['avaliacao', 'alteracoes', 'aprovada', 'proposta'], para: 'recusada', quem: 'gerente', precisa: 'avaliacao' },
  propor: { de: ['consulta', 'propria', 'aprovada', 'feito', 'perdido'], para: 'proposta', quem: 'autor', precisa: 'proposta' },
  fechar: { de: ['propria', 'aprovada', 'proposta'], para: 'feito', quem: 'autor' },
  perder: { de: ['consulta', 'propria', 'avaliacao', 'alteracoes', 'aprovada', 'proposta'], para: 'perdido', quem: 'autor' },
};
interface Quem { autor: boolean; gerente: boolean; /** O gerente pediu só alterações com valores, que se podem aceitar tal como estão. */ completo?: boolean }
/** "ativas" são as colunas que a loja usa. Sem a da proposta, uma consulta pode fechar-se logo da primeira. */
export const acoesPara = (estado: EstadoNoQuadro, { autor, gerente, completo = false }: Quem, ativas: readonly string[]): ComDestino[] => (Object.keys(TRANSICOES) as ComDestino[]).filter(a => {
  const { de, quem, precisa } = TRANSICOES[a];
  return (de.includes(estado) || (a === 'fechar' && estado === 'consulta' && !ativas.includes('proposta'))) && (quem === 'autor' ? autor : gerente) && (a !== 'aceitar' || completo) && (!precisa || ativas.includes(precisa));
});
/** As colunas para onde se move sem dizer mais nada: as da loja e, para voltar atrás, a primeira. À de aprovadas só volta quem já foi aprovado. */
export function destinosDe(p: { estado: EstadoNoQuadro; coluna: string | null; aprovada: boolean }, { autor, gerente }: Quem, colunas: { id: string; origem: Coluna | null }[]): string[] {
  if (!autor && !gerente) return [];
  const livre = ['consulta', 'propria', 'aprovada', 'proposta'].includes(p.estado), ha = (x: Coluna) => colunas.some(c => c.origem === x);
  // Uma terminada volta pela proposta ou por outro pedido de avaliação. Sem essas colunas, volta à primeira.
  const reabrir = autor && (p.estado === 'recusada' ? !ha('avaliacao') : (p.estado === 'feito' || p.estado === 'perdido') && !ha('proposta'));
  return colunas.filter(c => (c.origem === null ? livre && c.id !== p.coluna : c.origem === 'consultas' ? p.estado === 'propria' || reabrir : c.origem === 'aprovadas' && p.estado === 'propria' && p.aprovada)).map(c => c.id);
}

export const ESTADOS_DA_COLUNA: Record<Coluna, EstadoNoQuadro[]> = {
  consultas: ['consulta'], avaliacao: ['avaliacao'], alteracoes: ['alteracoes'], aprovadas: ['aprovada'], proposta: ['proposta'], concluidas: ['feito', 'perdido', 'recusada'],
};
/** Só estas têm período: o que está por resolver aparece sempre, por mais antigo que seja. */
export const COM_PERIODO: Coluna[] = ['consultas', 'concluidas'];
export const CARTOES_POR_COLUNA = 20;
export const CARTOES_MAXIMO = 200;
export const DIAS_NO_QUADRO = 30;

export const NOMES_DE_ORIGEM: Record<Coluna, string> = { consultas: 'Consultas', avaliacao: 'Em avaliação', alteracoes: 'Alterações pedidas', aprovadas: 'Aprovadas', proposta: 'Proposta ao cliente', concluidas: 'Concluídas' };
export const COLUNAS_MAXIMO = 12;
export const NOME_COLUNA_MAXIMO = 30;
/** O nome que a loja escolheu para o sítio onde a consulta está. Undefined se for o de origem: aí, o site tem o seu próprio texto. */
export function passoDe(estado: EstadoNoQuadro, nome: string | null | undefined): string | undefined {
  const deOrigem = COLUNAS.find(c => ESTADOS_DA_COLUNA[c].includes(estado));
  return nome && (!deOrigem || nome !== NOMES_DE_ORIGEM[deOrigem]) ? nome : undefined;
}
