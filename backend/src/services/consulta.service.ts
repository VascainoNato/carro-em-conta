import { hoje } from '../config/datas.ts';
import { DESCONTO_PADRAO } from '../config/regras.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { apagarConsultas, guardarConsulta, listarConsultas, marcarPartilhada, obterConsulta } from '../models/consulta.model.ts';
import { pode } from '../config/permissoes.ts';
import type { Permissao } from '../types/permissao.types.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Consulta, ConsultaVista, PedidoConsulta, ResultadoConsulta, VistoConsulta } from '../types/consulta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { FiltroMercado } from '../types/mercado.types.ts';
import { avaliar } from './avaliacao.service.ts';
import { comparar, evolucao, mercado, veiculos } from './mercado.service.ts';
import { simular } from './simulacao.service.ts';

/** O mesmo que GET /mercado/veiculos dá sem se pedir outro número. */
const CARROS_POR_PAGINA = 10;

/** O mercado do modelo nesse ano, que a calculadora mostra por baixo das contas. */
async function verMercado(db: Db, { marca, modelo, ano, combustivel }: FiltroMercado) {
  const f = { marca, modelo, ano, combustivel };
  const [m, e, v] = await Promise.all([mercado(db, f), evolucao(db, f), veiculos(db, f, 1, CARROS_POR_PAGINA)]);
  return { ...m, evolucao: e, veiculos: v };
}

/** Faz as contas outra vez no servidor: o histórico nunca guarda um preço enviado pelo navegador. */
async function calcular(db: Db, p: PedidoConsulta): Promise<{ resultado: ResultadoConsulta; visto: VistoConsulta }> {
  if (p.tipo === 'comparacao') {
    const modelos = await comparar(db, p.modelos);
    return { resultado: { resultados: modelos.map(({ resumo: { anuncios, mediana } }) => ({ anuncios, mediana })) }, visto: { modelos } };
  }
  const { entrada, contas } = p;
  const [avaliacao, doMercado] = await Promise.all([avaliar(db, entrada), p.tipo === 'calculadora' ? verMercado(db, entrada) : null]);
  const { precos, analise } = avaliacao, preco = precos?.mercado ?? null;
  // Na calculadora, a pessoa pode pôr outro valor no lugar do preço do mercado.
  const mediana = (p.tipo === 'calculadora' && p.contas?.mediana) || preco;
  const simulacao = contas && mediana ? simular({ perfil: 'lojista', desconto: DESCONTO_PADRAO, ...contas, mediana }) : null;
  return {
    resultado: simulacao
      ? { mercado: preco, valor: simulacao.valor, veredicto: simulacao.veredicto }
      : { mercado: preco, valor: null, veredicto: analise && { codigo: analise.codigo, mensagem: analise.mensagem } },
    visto: { avaliacao, simulacao, ...(doMercado && { mercado: doMercado }) },
  };
}

export async function guardar(db: Db, { id, loja }: Conta, p: PedidoConsulta): Promise<Consulta> {
  const { resultado, visto } = await calcular(db, p);
  return guardarConsulta(db, { contaId: id, lojaId: loja?.id ?? null }, p, resultado, visto, hoje());
}
function ouFalta<T>(c: T | null): T {
  if (!c) throw new ErroApi(404, 'NAO_ENCONTRADO', 'Esta consulta já não existe.');
  return c;
}
export async function abrir(db: Db, conta: Conta, id: string): Promise<ConsultaVista> {
  const lojaCom = (p: Permissao) => (pode(conta.tipo, p) ? conta.loja?.id ?? null : null);
  return ouFalta(await obterConsulta(db, { contaId: conta.id, daLoja: lojaCom('consultas:loja'), noChat: lojaCom('chat:usar') }, id));
}
export async function partilhar(db: Db, contaId: string, id: string): Promise<Consulta> {
  return ouFalta(await marcarPartilhada(db, contaId, id));
}
export const listar = (db: Db, contaId: string) => listarConsultas(db, contaId);
export async function apagar(db: Db, contaId: string, id?: string): Promise<null> {
  await apagarConsultas(db, contaId, id);
  return null;
}
