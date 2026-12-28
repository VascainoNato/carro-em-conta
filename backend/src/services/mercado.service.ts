import { DIAS_EVOLUCAO, FAIXAS_KM } from '../config/regras.ts';
import { avaliarQualidade, calcularDiferencaPorAno, contarProximidade, tratarDias, tratarResumo, tratarVeiculo } from '../hooks/mercado.hook.ts';
import { lembrar } from '../hooks/cache.hook.ts';
import { compararMesmoValor, descreverModelo } from '../hooks/relatorio.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { distanciasPorDistrito } from '../models/concelho.model.ts';
import { carrosDoModelo, medianaPorAno, medianaPorDia, medianaPorKm, precosAtivos, saidasDoMercado, ultimaRecolha, veiculosAtivos } from '../models/mercado.model.ts';
import type { Db } from '../types/db.types.ts';
import type { DistanciaDistrito, Evolucao, FiltroMercado, MetaMercado, ModeloComparado, PaginaVeiculos, ResumoMercado } from '../types/mercado.types.ts';

/** O mesmo filtro dá sempre o mesmo texto, venham os campos como vierem. */
const ordenar = (f: FiltroMercado) => [f.marca.toLowerCase(), f.modelo?.toLowerCase() ?? null, f.ano ?? null, f.anoMin ?? null, f.anoMax ?? null, f.km ?? null, f.kmMin ?? null, f.kmMax ?? null, f.combustivel ?? null, f.caixa ?? null, f.versao ?? null];
/** O preço em cada ano. O ano do filtro não conta. */
export const anos = (db: Db, f: FiltroMercado) => lembrar(db, 'anos', ordenar({ ...f, ano: null, anoMin: null, anoMax: null }), () => medianaPorAno(db, f));

/** Resumo do mercado para um modelo. */
export async function mercado(db: Db, f: FiltroMercado): Promise<{ resumo: ResumoMercado; meta: MetaMercado }> {
  return lembrar(db, 'mercado', ordenar(f), async () => {
    const [precos, saidas, recolha] = await Promise.all([precosAtivos(db, f), saidasDoMercado(db, f), ultimaRecolha(db)]);
    return {
      resumo: tratarResumo(precos, saidas),
      meta: { qualidade: avaliarQualidade(precos.anuncios), ultimaRecolha: recolha, todosOsAnos: !f.ano && !f.anoMin && !f.anoMax },
    };
  });
}

export async function evolucao(db: Db, f: FiltroMercado): Promise<Evolucao> {
  return lembrar(db, 'evolucao', ordenar(f), async () => {
    const [dias, porAno, porKm] = await Promise.all([medianaPorDia(db, f, DIAS_EVOLUCAO), anos(db, f), medianaPorKm(db, f, FAIXAS_KM)]);
    return { porDia: tratarDias(dias), porAno, porKm };
  });
}

/** Sem concelho não há distâncias e a lista fica na ordem de sempre. */
export async function lerDistancias(db: Db, concelho?: string | null): Promise<DistanciaDistrito[]> {
  if (!concelho) return [];
  const d = await distanciasPorDistrito(db, concelho);
  if (!d.length) throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo: 'concelho', mensagem: 'Escolha o concelho.' }]);
  return d;
}

export async function veiculos(db: Db, f: FiltroMercado, pagina: number, porPagina: number, concelho?: string | null): Promise<PaginaVeiculos> {
  const distancias = await lerDistancias(db, concelho);
  const linhas = await veiculosAtivos(db, f, porPagina, (pagina - 1) * porPagina, distancias);
  const total = linhas[0]?.total ?? 0;
  return {
    itens: linhas.map(l => tratarVeiculo(l, distancias)), total, pagina, paginas: Math.ceil(total / porPagina),
    proximidade: contarProximidade(distancias, total, linhas[0]?.no_distrito ?? 0, linhas[0]?.sem_distrito ?? 0),
  };
}

/** O dia da última recolha completa. */
export const recolha = (db: Db): Promise<string | null> => lembrar(db, 'recolha', null, () => ultimaRecolha(db));

export async function comparar(db: Db, filtros: FiltroMercado[]): Promise<ModeloComparado[]> {
  const modelos = await Promise.all(filtros.map(async filtro => {
    const [m, porAno, perfil] = await Promise.all([mercado(db, filtro), anos(db, filtro), lembrar(db, 'perfil', ordenar(filtro), async () => descreverModelo(await carrosDoModelo(db, filtro), filtro.modelo !== null))]);
    return { filtro, ...m, porAno, diferencaPorAno: calcularDiferencaPorAno(porAno), perfil };
  }));
  const mesmos = compararMesmoValor(modelos);
  return modelos.map((m, i) => ({ ...m, mesmoValor: mesmos[i] ?? null }));
}
