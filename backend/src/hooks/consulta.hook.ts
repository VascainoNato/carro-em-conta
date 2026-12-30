import { pode } from '../config/permissoes.ts';
import type { Conta } from '../types/conta.types.ts';
import type { ConsultaVista } from '../types/consulta.types.ts';
import type { Permissao } from '../types/permissao.types.ts';

/** O que esta conta pode abrir: as suas, as da loja se for o responsável, e as que recebeu no chat. */
export function quemAbre(conta: Conta) {
  const lojaCom = (p: Permissao) => (pode(conta.tipo, p) ? conta.loja?.id ?? null : null);
  return { contaId: conta.id, daLoja: lojaCom('consultas:loja'), noChat: lojaCom('chat:usar') };
}


/** Só o preço do mercado: sem o que se paga, as despesas, o lucro nem a resposta a essas contas. */
export function semContas(c: ConsultaVista): ConsultaVista {
  // O preço de um anúncio está à vista de todos: só as contas da loja é que não.
  if (c.tipo === 'comparacao' || (c.tipo === 'anuncio' && !c.contas)) return c;
  const visto = c.visto && 'avaliacao' in c.visto ? { ...c.visto, simulacao: null, avaliacao: { ...c.visto.avaliacao, analise: null, intervalo: null } } : c.visto;
  const entrada = { ...c.entrada, preco: null, reparacao: 0 };
  delete entrada.precoMin; delete entrada.precoMax;
  return { ...c, entrada, contas: null, valor: null, veredicto: null, visto };
}
