import { contasDe, operacaoDe, precoDe, type ConsultaDeCarro } from '../hooks/processo.hook.ts';
import { contarAcoes, contarEstados, contarMotivos, contarNoTempo, contarPorPessoa, tempoDeResposta } from '../models/desempenho.model.ts';
import { listarProcessos } from '../models/processo.model.ts';
import type { Db } from '../types/db.types.ts';
import type { Desempenho, Margem } from '../types/desempenho.types.ts';
import type { Acao } from '../types/processo.types.ts';
import { lucroDoNegocio } from './simulacao.service.ts';

const taxa = (feitos: number, perdidos: number) => (feitos + perdidos ? Math.round(feitos / (feitos + perdidos) * 100) : null);
const nova = (): Margem => ({ total: 0, negocios: 0, foraDasContas: 0 });
function somar(m: Margem, lucro: number | null) {
  if (lucro === null) m.foraDasContas++;
  else { m.total += lucro; m.negocios++; }
}

/** O desempenho da loja ou de uma pessoa. As somas fazem-se aqui: o site só mostra. */
export async function desempenho(db: Db, loja: string, { pessoa = null, dias }: { pessoa?: string | null | undefined; dias: number }): Promise<Desempenho> {
  const f = { loja, pessoa, dias }, passo = dias <= 31 ? 'dia' as const : dias <= 92 ? 'semana' as const : 'mes' as const;
  const [acoes, resposta, pessoas, estados, motivos, serie, { linhas }] = await Promise.all([
    contarAcoes(db, f), tempoDeResposta(db, f), contarPorPessoa(db, f), contarEstados(db, f), contarMotivos(db, f), contarNoTempo(db, f, passo),
    listarProcessos(db, loja, { estados: ['feito'], pessoa, dias, quantos: 100_000 }),
  ]);
  const compras = { numero: 0, valor: 0 }, vendas = { numero: 0, valor: 0 }, margemVendas = nova(), margemPrevista = nova(), porPessoa = new Map<string, number>();
  for (const { consulta, autor, processo } of linhas) {
    const c = consulta as ConsultaDeCarro, final = processo.precoFinal!, comprar = operacaoDe(c) === 'comprar', contas = c.contas && contasDe(c), grupo = comprar ? compras : vendas;
    grupo.numero++; grupo.valor += final;
    const lucro = contas ? lucroDoNegocio({ operacao: comprar ? 'comprar' : 'vender', reparacao: contas.reparacao, iva: contas.iva, pago: precoDe(c), mediana: c.mercado }, final) : null;
    somar(comprar ? margemPrevista : margemVendas, lucro);
    if (!comprar && lucro !== null) porPessoa.set(autor.id, (porPessoa.get(autor.id) ?? 0) + lucro);
  }
  const de = (a: Acao) => acoes.find(x => x.acao === a)?.total ?? 0, soma = (k: 'consultas' | 'feitos' | 'perdidos') => pessoas.reduce((s, p) => s + p[k], 0), feitos = soma('feitos'), perdidos = soma('perdidos');
  return {
    totais: {
      consultas: soma('consultas'), pedidas: de('pedir'), aprovadas: de('aprovar') + de('aceitar'), corrigidas: acoes.find(x => x.acao === 'aprovar')?.corrigidas ?? 0, alteracoes: de('devolver'), recusadas: de('recusar'),
      feitos, perdidos, taxa: taxa(feitos, perdidos), compras, vendas, margemVendas, margemPrevista, resposta,
    },
    passo, serie, estados, motivos, pessoas: pessoas.map(p => ({ ...p, taxa: taxa(p.feitos, p.perdidos), margemVendas: porPessoa.get(p.id) ?? 0 })),
  };
}
