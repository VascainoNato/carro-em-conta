import { hoje } from '../config/datas.ts';
import { LIGADOS } from '../config/lembretes.ts';
import { nomeNaGaragem } from '../hooks/garagem.hook.ts';
import { avisoDe, proximosPrazos } from '../hooks/lembretes.hook.ts';
import { apagarLembretes, gravarLembretes, lerLembretes, marcarLembrados, type Avisados } from '../models/lembrete.model.ts';
import type { LinhaViatura } from '../models/viatura.model.ts';
import type { Db } from '../types/db.types.ts';
import { TIPOS_LEMBRETE, type CarroLembrado, type Lembretes, type PedidoLembretes } from '../types/lembrete.types.ts';

type Carro = Pick<LinhaViatura, 'id' | 'ano'>;
const NENHUM: PedidoLembretes = { iuc: null, inspecao: null, seguro: null };

/** As datas que já passaram não voltam ao formulário: vai a que se segue. */
export async function lembretesDe(db: Db, carro: Carro, dia = hoje()): Promise<Lembretes> {
  const [l] = await lerLembretes(db, [carro.id]), { iuc, inspecao: i, seguro } = l ?? NENHUM, proximos = proximosPrazos({ iuc, inspecao: i, seguro }, carro.ano, dia), data = i?.data && i.data >= dia ? i.data : null;
  return { iuc, inspecao: i?.matricula || data ? { matricula: i!.matricula, data } : null, seguro: proximos.find(p => p.tipo === 'seguro')?.dia ?? seguro, proximos, tipos: TIPOS_LEMBRETE.filter(t => LIGADOS[t]) };
}

/** Quem escolhe um prazo que já está perto vê-o no ecrã: o primeiro aviso é o seguinte. */
export async function guardarLembretes(db: Db, carro: Carro, pedido: PedidoLembretes, dia = hoje()) {
  if (!pedido.iuc && !pedido.inspecao && !pedido.seguro) return apagarLembretes(db, carro.id);
  const antes = (await lerLembretes(db, [carro.id]))[0]?.avisados ?? {}, avisados: Avisados = {};
  for (const p of proximosPrazos(pedido, carro.ano, dia)) {
    const ja = antes[p.tipo], chave = ja?.startsWith(p.dia) ? ja : avisoDe(p, dia);
    if (chave) avisados[p.tipo] = chave;
  }
  await gravarLembretes(db, carro.id, pedido, avisados);
}

/** Os prazos a avisar neste dia, já marcados como avisados. Chama-se com os carros trancados. */
export async function lembrarHoje(t: Db, carros: LinhaViatura[], dia: string): Promise<CarroLembrado[]> {
  const linhas = new Map((await lerLembretes(t, carros.map(c => c.id))).map(l => [l.viatura, l])), lista: CarroLembrado[] = [];
  for (const c of carros) {
    const l = linhas.get(c.id), novos: Avisados = {};
    for (const p of l ? proximosPrazos(l, c.ano, dia) : []) {
      const chave = avisoDe(p, dia);
      if (!chave || l!.avisados[p.tipo] === chave) continue;
      novos[p.tipo] = chave; lista.push({ id: c.id, carro: c.nome ?? nomeNaGaragem(c), ...p });
    }
    if (Object.keys(novos).length) await marcarLembrados(t, c.id, novos);
  }
  return lista.sort((a, b) => a.dia.localeCompare(b.dia));
}
