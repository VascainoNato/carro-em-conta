import type { Conta } from '../types/conta.types.ts';
import type { Comparacao, IdadeConta, MotivoRecuperacao, PedidoRecuperacao } from '../types/recuperacao.types.ts';

export const MOTIVOS: Record<MotivoRecuperacao, string> = {
  'sem-acesso': 'Já não tem acesso ao email', 'mudou-emprego': 'O email era de uma empresa onde já não está',
  'email-errado': 'Enganou-se a escrever o email', 'conta-usada': 'Acha que outra pessoa usa a conta', outro: 'Outro motivo',
};
const IDADES: Record<IdadeConta, string> = { 'menos-1-mes': 'Há menos de 1 mês', '1-a-6-meses': 'Entre 1 e 6 meses', 'mais-6-meses': 'Há mais de 6 meses', 'nao-sei': 'Não se lembra' };
const TIPOS = { particular: 'Particular', lojista: 'Profissional', gerente: 'Gerente de uma loja', vendedor: 'Vendedor de uma loja' };
const VAZIO = '—';

/** Uma só linha: uma mudança de linha no nome podia imitar outra resposta. */
const linha = (t: string) => t.replace(/\s+/g, ' ').trim();
/** Sem acentos nem maiúsculas: quem escreve à pressa não os põe. */
const simples = (t: string) => linha(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function idadeDaConta(criadaEm: string, agora: Date): IdadeConta {
  const ha = (meses: number) => { const d = new Date(agora); d.setUTCMonth(d.getUTCMonth() - meses); return d; };
  const criada = new Date(criadaEm);
  return criada > ha(1) ? 'menos-1-mes' : criada >= ha(6) ? '1-a-6-meses' : 'mais-6-meses';
}

/** Cada resposta ao lado do valor da conta. Sem conta, só as respostas. */
export function compararRecuperacao(p: PedidoRecuperacao, conta: Conta | null, agora: Date): Comparacao[] {
  const comparar = (campo: string, resposta = '', valor = ''): Comparacao =>
    ({ campo, resposta: linha(resposta) || VAZIO, conta: linha(valor) || VAZIO, certo: conta && simples(resposta) === simples(valor) });
  const data = conta && new Intl.DateTimeFormat('pt-PT', { dateStyle: 'long', timeZone: 'Europe/Lisbon' }).format(new Date(conta.criadaEm));
  return [
    comparar('Nome', p.nome, conta?.nome),
    comparar('Tipo de conta', TIPOS[p.tipo], conta ? TIPOS[conta.tipo] : ''),
    ...(p.tipo === 'lojista' || conta?.stand ? [comparar('Nome do stand', p.nomeStand, conta?.stand?.nome), comparar('NIF', p.nif, conta?.stand?.nif)] : []),
    comparar('Código postal', p.codigoPostal, conta?.morada.codigoPostal),
    { campo: 'Conta criada', resposta: IDADES[p.criada], conta: data ?? VAZIO, certo: conta && p.criada !== 'nao-sei' ? idadeDaConta(conta.criadaEm, agora) === p.criada : null },
  ];
}
