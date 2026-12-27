import type { Relatorios } from '../types/relatorio.types.ts';

/** Pede ao site o mesmo PDF que a pessoa pode descarregar. Vai com a sessão dela, por isso nunca abre a consulta de outra conta. */
export function criarRelatorios(siteUrl: string): Relatorios {
  const url = new URL('pdf', siteUrl);
  return {
    criar: async (consulta, token, comContas = true) => {
      const r = await fetch(url, {
        method: 'POST', headers: { 'content-type': 'application/json', cookie: `sessao=${token}` }, body: JSON.stringify({ consulta, ...(!comContas && { semContas: true }) }),
        redirect: 'error', signal: AbortSignal.timeout(45_000), // Com "error", a sessão nunca segue para outro endereço.
      });
      if ([401, 404, 409].includes(r.status)) return null; // 409: cancelada entretanto.
      if (!r.ok || r.headers.get('content-type') !== 'application/pdf') throw Object.assign(new Error('O site não devolveu o PDF.'), { code: `PDF_${r.status}` });
      const ler = (nome: string) => decodeURIComponent(r.headers.get(nome) ?? '');
      return { nome: ler('x-relatorio-nome'), titulo: ler('x-relatorio-titulo'), carro: ler('x-relatorio-carro'), dados: Buffer.from(await r.arrayBuffer()) };
    },
  };
}
