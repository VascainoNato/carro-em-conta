import { hoje } from '../config/datas.ts';
import { PARECENCA_MINIMA } from '../config/regras.ts';
import { lerPesquisa, limparParaGuardar } from '../hooks/pesquisa.hook.ts';
import { guardarSemResultado, procurarModelos } from '../models/catalogo.model.ts';
import { precosAtivos } from '../models/mercado.model.ts';
import type { Db } from '../types/db.types.ts';
import type { FiltroMercado } from '../types/mercado.types.ts';
import type { Candidato, ResultadoPesquisa } from '../types/pesquisa.types.ts';

/** Experimenta cada forma de ler o texto e ordena os modelos pela parecença. */
async function candidatos(db: Db, texto: string, limite: number): Promise<FiltroMercado[]> {
  const { leituras, ...resto } = lerPesquisa(texto);
  const listas = await Promise.all(leituras.map(async l =>
    (await procurarModelos(db, l.texto, PARECENCA_MINIMA, limite)).map(c => ({ ...c, ano: l.ano }))));
  const melhores = new Map<string, Candidato & { ano: number | null }>();
  for (const c of listas.flat().sort((a, b) => b.parecenca - a.parecenca || b.anuncios - a.anuncios)) {
    const chave = `${c.marca}|${c.modelo}`;
    if (!melhores.has(chave)) melhores.set(chave, c);
  }
  return [...melhores.values()].slice(0, limite).map(({ marca, modelo, ano }) => ({ marca, modelo, ano, ...resto }));
}

export const sugerir = (db: Db, texto: string) => candidatos(db, texto, 6);

/** Escolhe o melhor modelo. Sem resultado, guarda o texto para melhorar o dicionário. */
export async function pesquisar(db: Db, texto: string): Promise<ResultadoPesquisa> {
  const [filtro = null] = await candidatos(db, texto, 1);
  const anuncios = filtro ? (await precosAtivos(db, filtro)).anuncios : 0;
  const aGuardar = limparParaGuardar(texto);
  if (!anuncios && aGuardar) await guardarSemResultado(db, aGuardar, hoje());
  return { filtro, anuncios };
}
