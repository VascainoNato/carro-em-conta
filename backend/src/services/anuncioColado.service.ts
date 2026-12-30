import { hoje } from '../config/datas.ts';
import { juntarVersao } from '../config/versoes.ts';
import { historiaDe, lerAnuncioColado } from '../hooks/anuncioColado.hook.ts';
import { procurarPorLink } from '../models/anuncioColado.model.ts';
import type { LeituraAnuncio, LinkLido } from '../types/anuncioColado.types.ts';
import type { Avaliacao, EntradaAvaliacao, MarcaCatalogo } from '../types/avaliacao.types.ts';
import type { Db } from '../types/db.types.ts';
import { avaliar, catalogo } from './avaliacao.service.ts';

/** Como o modelo aparece na lista do site: com a versão, se ela lá estiver. */
function naLista(lista: MarcaCatalogo[], marca: string | null, modelo: string | null, variante: string | null): string | null {
  const nomes = lista.find(m => m.marca === marca)?.modelos.map(m => m.modelo) ?? [];
  return [modelo && juntarVersao(modelo, variante), modelo].find(m => m && nomes.includes(m)) ?? null;
}

/** Nunca abre a página do anúncio: usa o que já temos e o que a pessoa colou. O texto não se guarda. */
export async function lerAnuncio(db: Db, { link, texto }: { link: LinkLido; texto: string }, comSessao: boolean): Promise<LeituraAnuncio> {
  const [nosso, lista] = await Promise.all([procurarPorLink(db, link.url), catalogo(db)]);
  if (!nosso) return { link: link.url, site: link.site, encontrado: false, carro: lerAnuncioColado(link, texto, lista, Number(hoje().slice(0, 4))), historia: null };
  const { marca, modelo, variante, ano, km, combustivel, caixa, preco } = nosso;
  return { link: link.url, site: link.site, encontrado: true, carro: { marca, modelo: naLista(lista, marca, modelo, variante), ano, km, combustivel, caixa, preco }, historia: comSessao ? historiaDe(nosso) : null };
}

/** O anúncio no mercado. Volta a procurá-lo: do navegador só vem o link, e nunca o que sabemos dele. */
export async function avaliarAnuncio(db: Db, entrada: EntradaAvaliacao, link: string): Promise<Avaliacao> {
  const nosso = await procurarPorLink(db, link);
  return { ...await avaliar(db, entrada, nosso ? [entrada, nosso] : [entrada]), anuncio: nosso && historiaDe(nosso) };
}
