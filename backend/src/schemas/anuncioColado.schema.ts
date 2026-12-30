import { z } from 'zod';
import { lerLink } from '../hooks/anuncioColado.hook.ts';

const FALTA = 'Cole o link completo do anúncio.';
/** As aplicações partilham uma frase com o link lá dentro. */
const colado = z.string(FALTA).trim().min(1, FALTA).max(1000, 'O link é demasiado comprido.').transform((t, ctx) => {
  const link = lerLink(t);
  if (link) return link;
  ctx.addIssue({ code: 'custom', message: FALTA });
  return z.NEVER;
});
export const lerAnuncioSchema = z.object({ link: colado, texto: z.string().max(10_000, 'O texto é demasiado comprido. Cole só o título e os dados do veículo.').default('') });
/** O link já limpo, para guardar com a consulta. */
export const linkSchema = colado.transform(l => l.url);
