import type { Relatorio, Relatorios } from '../types/relatorio.types.ts';

/** Pede ao site o mesmo PDF que a pessoa pode descarregar. Vai com a sessão dela, ou com um bilhete só para esta consulta: nunca abre a de outra conta. */
export function criarRelatorios(siteUrl: string): Relatorios {
  const url = new URL('pdf', siteUrl);
  async function pedir(corpo: object, cabecalhos: Record<string, string> = {}): Promise<Relatorio | null> {
    const r = await fetch(url, {
      method: 'POST', headers: { 'content-type': 'application/json', ...cabecalhos }, body: JSON.stringify(corpo),
      redirect: 'error', signal: AbortSignal.timeout(45_000), // Com "error", a sessão e o bilhete nunca seguem para outro endereço.
    });
    if ([401, 404, 409].includes(r.status)) return null; // 409: cancelada entretanto.
    if (!r.ok || r.headers.get('content-type') !== 'application/pdf') throw Object.assign(new Error('O site não devolveu o PDF.'), { code: `PDF_${r.status}` });
    const ler = (nome: string) => decodeURIComponent(r.headers.get(nome) ?? '');
    return { nome: ler('x-relatorio-nome'), titulo: ler('x-relatorio-titulo'), carro: ler('x-relatorio-carro'), dados: Buffer.from(await r.arrayBuffer()) };
  }
  return {
    criar: (consulta, quem, comContas = true) => pedir({ consulta, ...(!comContas && { semContas: true }) }, 'sessao' in quem ? { cookie: `sessao=${quem.sessao}` } : { 'x-bilhete': quem.bilhete }),
    proposta: codigo => pedir({ proposta: codigo }),
  };
}
