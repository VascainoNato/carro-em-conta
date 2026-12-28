import type { z } from 'zod';

type Campos = Record<string, unknown>;
const tem = (v: unknown) => v !== undefined && v !== null;

/** Um intervalo ao contrário é um engano, e não uma lista vazia. */
export const intervalosCertos = (campos: string[]) => (f: Campos, ctx: z.RefinementCtx): void => {
  for (const c of campos) {
    const de = f[`${c}Min`] as string | number | null | undefined, ate = f[`${c}Max`] as string | number | null | undefined;
    if (tem(de) && tem(ate) && de! > ate!) ctx.addIssue({ code: 'custom', path: [`${c}Max`], message: 'Tem de ser igual ou maior do que o primeiro.' });
  }
};

/** Ou se sabe o valor certo, ou se dá um intervalo. */
export const semMisturar = (campos: string[]) => (f: Campos, ctx: z.RefinementCtx): void => {
  for (const c of campos) if (tem(f[c]) && (tem(f[`${c}Min`]) || tem(f[`${c}Max`]))) ctx.addIssue({ code: 'custom', path: [c], message: 'Indique o valor exato ou um intervalo, e não os dois.' });
};

/** Basta um dos lados: "desde 2018" ou "até 100.000 km". */
export const valorOuIntervalo = (faltas: Record<string, string>) => (f: Campos, ctx: z.RefinementCtx): void => {
  for (const [c, message] of Object.entries(faltas)) if (![c, `${c}Min`, `${c}Max`].some(k => tem(f[k]))) ctx.addIssue({ code: 'custom', path: [c], message });
};

const LIMITES = ['anoMin', 'anoMax', 'kmMin', 'kmMax', 'precoMin', 'precoMax'];
/** Um limite a null é o mesmo que não o indicar: assim o mesmo pedido fica sempre guardado da mesma forma. */
export const semLimitesVazios = <T extends object>(f: T): T => Object.fromEntries(Object.entries(f).filter(([c, v]) => tem(v) || !LIMITES.includes(c))) as T;
