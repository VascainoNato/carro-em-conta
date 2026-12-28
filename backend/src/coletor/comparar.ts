import { gravarAnuncios, marcarFaltas, marcarRepetidos } from '../models/anuncio.model.ts';
import { refazerCatalogo } from '../models/catalogo.model.ts';
import { refazerZonas } from '../models/zona.model.ts';
import { inserirExecucao, totalUltimaCompleta } from '../models/execucao.model.ts';
import { inserirFonte, procurarFonte } from '../models/fonte.model.ts';
import { gravarPrecosAlterados, gravarPrecosIniciais } from '../models/historicoPreco.model.ts';
import { apagarRecolha, contarNovos, contarPrecosAlterados, inserirRecolha } from '../models/recolha.model.ts';
import type { AnuncioLido, LinhaRecolha } from '../types/anuncio.types.ts';
import type { Resultado, ResumoRecolha } from '../types/coletor.types.ts';
import type { Db } from '../types/db.types.ts';
import { normalizar } from './normalizar.ts';

export const FALTAS_PARA_ENCERRAR = 3;
export const MINIMO = 0.8;

export const registarFonte = inserirFonte;

export async function fonteAutorizada(db: Db, nome: string): Promise<number> {
  const f = await procurarFonte(db, nome);
  if (!f) throw new Error(`Fonte desconhecida: ${nome}. Corra "npm run bd".`);
  if (!f.autorizada || !f.autorizacao_ref) throw new Error(`Fonte ${nome} sem autorização registada.`);
  return f.id;
}

const paraLinha = (a: AnuncioLido): LinhaRecolha => ({
  id_externo: a.idExterno, url: a.url, titulo: a.titulo, preco: a.preco, ano: a.ano, km: a.km,
  combustivel: a.combustivel, caixa: a.caixa, distrito: a.distrito ?? null, ...normalizar(a),
});

/** Compara a recolha da noite com o que já existe. Tudo ou nada: usa uma transação. */
export async function guardar(db: Db, nome: string, r: Resultado, data: string): Promise<ResumoRecolha> {
  const fonteId = await fonteAutorizada(db, nome);
  await db.query('begin');
  try {
    const anterior = await totalUltimaCompleta(db, fonteId);
    const unicos = [...new Map(r.anuncios.map(a => [a.idExterno, a])).values()];
    // Compara o que a fonte entregou, e não o que sobrou: mudar um filtro não é uma recolha falhada.
    const total = unicos.length ? r.lidos ?? unicos.length : 0;
    const suficiente = total > 0 && total >= anterior * MINIMO;
    const completa = r.completa && suficiente;
    const nota = [r.nota, suficiente ? null : `Só ${total} anúncios, contra ${anterior} na última recolha completa`].filter(Boolean).join('; ') || null;
    const estado = total ? (completa ? 'completa' : 'parcial') : 'falhou';

    const execucaoId = await inserirExecucao(db, { fonteId, data, estado, total, nota });
    await inserirRecolha(db, execucaoId, unicos.map(paraLinha));
    const precosAlterados = await contarPrecosAlterados(db, execucaoId, fonteId);
    const novos = await contarNovos(db, execucaoId, fonteId);

    // A ordem conta: o histórico compara com o preço antigo, que gravarAnuncios substitui.
    await gravarPrecosAlterados(db, execucaoId, fonteId, data);
    await gravarAnuncios(db, execucaoId, fonteId, data);
    await gravarPrecosIniciais(db, fonteId, data);

    // Uma recolha incompleta nunca encerra anúncios.
    const encerrados = completa ? await marcarFaltas(db, execucaoId, fonteId, data, FALTAS_PARA_ENCERRAR) : 0;
    await apagarRecolha(db, execucaoId);
    await marcarRepetidos(db);
    await refazerCatalogo(db);
    await refazerZonas(db);
    await db.query('commit');
    return { fonte: nome, total, guardados: unicos.length, novos, precosAlterados, encerrados, completa, nota };
  } catch (e) { await db.query('rollback'); throw e; }
}
