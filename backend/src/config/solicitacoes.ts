import { DISTRITOS } from './distritos.ts';
import type { EstadoNoQuadro } from '../types/processo.types.ts';
import type { ColunaPedidos, Espera, EstadoAtendimento, FaseAtendimento } from '../types/solicitacao.types.ts';
import { ILHAS } from './zona.ts';

/** Onde pode haver stands: os distritos do Continente e as duas regiões autónomas. O vocabulário é o da coluna "zona" de concelho. */
export const ZONAS_DE_STANDS = [...DISTRITOS, ...ILHAS] as const;
/** Pedidos novos de uma pessoa num dia. Não há limite de stands. */
export const SOLICITACOES_POR_DIA = 5;
/** Se a pessoa pedir outra vez o mesmo modelo dentro destes dias, os mesmos stands só são avisados no site. */
export const DIAS_ENTRE_EMAILS = 7;
/** Ao fim destes dias pergunta-se se ainda há interesse. Nada se encerra sozinho. */
export const DIAS_PARA_PERGUNTAR = 60;

/** Até quantos pedidos se desenham um a um no mapa. Os outros contam na mesma no número de cada concelho. */
export const PONTOS_NO_MAPA = 500;
/** Quilómetros que se podem escolher no filtro. */
export const DISTANCIAS = [25, 50, 100, 200] as const;

/** O que se pode fazer a cada estado. Encerrada não tem volta: para pedir outra vez, faz-se um pedido novo. */
export const MUDANCAS = { aberta: ['pausada', 'encerrada'], pausada: ['aberta', 'encerrada'], encerrada: [] } as const;

/** Enquanto a loja trata do pedido. */
export const A_TRATAR: EstadoAtendimento[] = ['aceite', 'avaliar', 'preparar', 'proposta', 'conversa', 'confirmar'];
/** Há quantos dias inteiros espera um pedido que a loja ainda não atendeu: no mapa começa a verde, passa a amarelo e depois a vermelho. */
export const DIAS_DE_ESPERA = { atencao: 2, urgente: 5 };
export const nivelDaEspera = (dias: number): Espera['nivel'] => (dias >= DIAS_DE_ESPERA.urgente ? 'urgente' : dias >= DIAS_DE_ESPERA.atencao ? 'atencao' : 'recente');
/** Os dois já estão a falar. */
export const EM_CONVERSA: EstadoAtendimento[] = ['conversa', 'confirmar'];
/** Quando a loja vê o contacto da pessoa: enquanto trata do pedido e depois do negócio feito. */
export const COM_CONTACTO: EstadoAtendimento[] = [...A_TRATAR, 'feito'];
/** De que fases se pode passar a cada uma. Só se anda para a frente: o que se corrige dentro da loja não aparece ao particular. "desistiu" não tem volta. */
export const VEM_DE: Record<Exclude<FaseAtendimento, 'aceite'>, EstadoAtendimento[]> = { 
  avaliar: ['aceite'], preparar: ['aceite', 'avaliar'], proposta: ['aceite', 'avaliar', 'preparar', 'proposta'],
  // Só o particular: falar com o stand, não ter interesse, e confirmar o negócio que o stand deu como feito.
  conversa: ['proposta'], recusada: ['proposta', 'conversa'], feito: ['confirmar'],
  confirmar: ['aceite', 'avaliar', 'preparar', 'proposta', 'conversa'], desistiu: A_TRATAR,
};
/** Onde cada fase aparece no quadro do particular. */
export const COLUNA_DA_FASE: Record<FaseAtendimento, ColunaPedidos> = { aceite: 'avaliacao', avaliar: 'avaliacao', preparar: 'avaliacao', proposta: 'proposta', conversa: 'conversa', confirmar: 'conversa', feito: 'terminados', recusada: 'terminados', desistiu: 'terminados' };
/** Os pedidos mais recentes que entram nesse quadro. Os outros estão no histórico. */
export const PEDIDOS_NO_QUADRO = 100;
/**
 * O que o particular fica a saber quando a consulta da loja muda de sítio no quadro. Uma recusa do gerente não lhe diz nada: a loja ainda pode corrigir e voltar a pedir.
 * A coluna "proposta" também não: só conta uma proposta enviada mesmo.
 */
export const FASE_DO_QUADRO: Partial<Record<EstadoNoQuadro, Exclude<FaseAtendimento, 'aceite'>>> = { consulta: 'avaliar', avaliacao: 'preparar', alteracoes: 'preparar', aprovada: 'preparar', propria: 'preparar', proposta: 'preparar', feito: 'confirmar', perdido: 'desistiu' };
/** As fases que seguem também por email. */
export const FASES_POR_EMAIL: readonly FaseAtendimento[] = ['aceite', 'proposta'];
