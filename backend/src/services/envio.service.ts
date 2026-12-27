import { CALCULADORA_PAUSA, RELATORIO_REPETIR, RELATORIOS_POR_HORA } from '../config/conta.ts';
import { emailRelatorio } from '../hooks/email.hook.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Consulta } from '../types/consulta.types.ts';
import type { Correio } from '../types/email.types.ts';
import type { Relatorios } from '../types/relatorio.types.ts';

interface Opcoes { correio: Correio; relatorios: Relatorios; /** Segundos. */ pausa?: number; repetir?: number[] }
export type Envios = ReturnType<typeof criarEnvios>;

/** Envia o PDF de cada consulta para o email da conta. Corre à parte: a pessoa não espera por isto, e uma falha não estraga o resultado. */
export function criarEnvios({ correio, relatorios, pausa = CALCULADORA_PAUSA, repetir = RELATORIO_REPETIR }: Opcoes) {
  const marcados = new Map<string, NodeJS.Timeout>(), feitos = new Map<string, number[]>();

  function marcar(id: string, segundos: number, fazer: () => Promise<void>) {
    clearTimeout(marcados.get(id));
    marcados.set(id, setTimeout(() => { marcados.delete(id); void fazer(); }, segundos * 1000).unref());
  }
  function cabeNoLimite(contaId: string) {
    const umaHora = Date.now() - 3_600_000;
    for (const [c, datas] of feitos) if (datas.at(-1)! < umaHora) feitos.delete(c);
    const datas = (feitos.get(contaId) ?? []).filter(d => d > umaHora);
    if (datas.length >= RELATORIOS_POR_HORA) return false;
    feitos.set(contaId, [...datas, Date.now()]);
    return true;
  }
  async function enviar(c: Pick<Consulta, 'id' | 'numero'>, conta: Conta, token: string, tentativa = 0): Promise<void> {
    const { id, numero } = c;
    try {
      const r = await relatorios.criar(id, token);
      if (r) await correio.enviar({ para: conta.email, ...emailRelatorio({ ...r, numero }), anexos: [{ nome: r.nome, tipo: 'application/pdf', dados: r.dados }] });
    } catch (e: any) {
      // O erro pode trazer o email, por isso só se regista o código dele.
      console.error(`Falha ao enviar o PDF da consulta ${numero}:`, e?.code ?? 'desconhecida', e?.responseCode ?? '');
      const espera = repetir[tentativa], recusado = e?.responseCode >= 500;
      // Se entretanto a mesma consulta foi feita outra vez, esse envio já leva tudo.
      if (espera !== undefined && !recusado && !marcados.has(id)) marcar(id, espera, () => enviar(c, conta, token, tentativa + 1));
    }
  }

  return {
    /** Na calculadora cada valor refaz as contas: espera que a pessoa pare e envia só as últimas. */
    pedir: (c: Pick<Consulta, 'id' | 'numero' | 'tipo'>, conta: Conta, token: string) => marcar(c.id, c.tipo === 'calculadora' ? pausa : 0, async () => {
      if (cabeNoLimite(conta.id)) await enviar(c, conta, token);
      else console.error(`PDF da consulta ${c.numero} não enviado: a conta passou o limite por hora.`);
    }),
  };
}
