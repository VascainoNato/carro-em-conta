import { hoje } from '../config/datas.ts';
import { ANOS_INTERVALO_LARGO, BASE_ALTA, CONCORRENTES_NO_RELATORIO, DISPERSAO_MAXIMA, DISTRITOS_NO_RELATORIO, LINHA_KM, MARGEM_MESMO_VALOR, MINIMO_ANUNCIOS, MINIMO_PESOS, MINIMO_POR_ANO, MINIMO_POR_GRUPO, PASSOS_PARECIDOS, PROXIMOS } from '../config/regras.ts';
import type { Criterio, DetalheAvaliacao, EntradaAvaliacao, ModeloProximo, NivelBase, PontoLinha, Precos } from '../types/avaliacao.types.ts';
import type { CarroDoPerfil, GrupoPreco, MaisComum, ModeloComparado, PerfilModelo, PesosPreco, VeiculoBruto } from '../types/mercado.types.ts';
import { calcularPrecos, criterioDe, dentroDe } from './avaliacao.hook.ts';
import { larguraAnos } from './intervalo.hook.ts';
import { nomeOrigem, tratarVeiculo } from './mercado.hook.ts';

type CarroPesado = Pick<CarroDoPerfil, 'ano' | 'km' | 'preco' | 'combustivel' | 'caixa'>;
const soma = (l: number[]) => l.reduce((s, x) => s + x, 0);
const mediana = (l: number[]) => calcularPrecos([...l].sort((a, b) => a - b)).mercado;

function agrupar<T>(l: T[], chave: (x: T) => string | null): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const x of l) {
    const c = chave(x);
    if (c === null) continue;
    const g = grupos.get(c);
    if (g) g.push(x); else grupos.set(c, [x]);
  }
  return grupos;
}

/** Mínimos quadrados sobre o logaritmo do preço, com o ano e os km ao mesmo tempo. Cada carro só se compara com os do mesmo combustível e da mesma caixa, para um elétrico novo não fazer parecer que os km pesam mais. null se os dados não mostrarem as duas descidas. */
export function calcularPesos(carros: CarroPesado[], preco: number): PesosPreco | null {
  const uteis = carros.filter(c => c.ano !== null && c.km !== null && c.preco > 0);
  if (uteis.length < MINIMO_PESOS) return null;
  const linhas = [...agrupar(uteis, c => `${c.combustivel}|${c.caixa}`).values()].flatMap(g => {
    const pontos = g.map(c => [c.ano!, c.km! / 10_000, Math.log(c.preco)] as const);
    const [ma, mk, mp] = [0, 1, 2].map(i => soma(pontos.map(p => p[i]!)) / g.length) as [number, number, number];
    return pontos.map(([a, k, p]) => [a - ma, k - mk, p - mp] as const);
  });
  const s = (i: number, j: number) => soma(linhas.map(l => l[i]! * l[j]!));
  const aa = s(0, 0), ak = s(0, 1), kk = s(1, 1), ap = s(0, 2), kp = s(1, 2), det = aa * kk - ak * ak;
  const euros = (peso: number) => Math.round(preco * (1 - Math.exp(peso)));
  // Tudo do mesmo ano: só se sabe o que pesam os km.
  if (!aa) return kk && kp < 0 ? { porAno: null, por10Mil: euros(kp / kk), carros: uteis.length } : null;
  // Se o ano e os km andarem sempre juntos, não se sabe qual dos dois baixa o preço.
  if (det <= 1e-3 * aa * kk || !kk) return null;
  const ano = (ap * kk - kp * ak) / det, km = (kp * aa - ap * ak) / det;
  if (ano <= 0 || km >= 0) return null;
  return { porAno: euros(-ano), por10Mil: euros(km), carros: uteis.length };
}

/** O preço do meio de cada grupo, do que tem mais carros para o que tem menos. Um só grupo não compara nada. */
export function precosPorGrupo<T extends { preco: number }>(carros: T[], chave: (c: T) => string | null, maximo = Infinity): GrupoPreco[] {
  const grupos = [...agrupar(carros, chave)].filter(([, l]) => l.length >= MINIMO_POR_GRUPO)
    .map(([nome, l]) => ({ nome, mediana: mediana(l.map(c => c.preco)), anuncios: l.length }))
    .sort((a, b) => b.anuncios - a.anuncios || a.nome.localeCompare(b.nome, 'pt')).slice(0, maximo);
  return grupos.length > 1 ? grupos : [];
}

/** O preço do meio ao longo dos km. Cada ponto tem o mesmo número de carros: um só anúncio muito caro não faz um pico. */
export function linhaDosKm(carros: { km: number; preco: number }[]): PontoLinha[] {
  if (carros.length < LINHA_KM.carros) return [];
  const ordem = [...carros].sort((a, b) => a.km - b.km), quantos = Math.min(LINHA_KM.maximo, Math.max(LINHA_KM.minimo, Math.floor(ordem.length / LINHA_KM.porPonto)));
  const grupos = Array.from({ length: quantos }, (_, i) => ordem.slice(Math.round(i * ordem.length / quantos), Math.round((i + 1) * ordem.length / quantos)));
  // Muitos carros com os mesmos km dariam dois pontos no mesmo sítio: ficam num só.
  const pontos = [...agrupar(grupos, g => String(mediana(g.map(c => c.km))))].map(([km, g]) => ({ km: Number(km), mediana: mediana(g.flat().map(c => c.preco)), anuncios: g.flat().length }));
  return pontos.length > 1 ? pontos : [];
}

/** Outros modelos, de anos próximos, com um preço do meio parecido. De cada um fica o ano com o preço mais próximo. */
export function modelosProximos(modelos: ModeloProximo[], e: Pick<EntradaAvaliacao, 'marca' | 'ano'> & { modelo: string }, preco: number): ModeloProximo[] {
  if (e.ano === null) return [];
  const longe = (m: ModeloProximo) => Math.abs(m.mediana - preco), mesmo = (m: ModeloProximo) => m.marca.toLowerCase() === e.marca.toLowerCase() && m.modelo === e.modelo.toLowerCase();
  const perto = modelos.filter(m => !mesmo(m) && Math.abs(m.ano - e.ano!) <= PROXIMOS.anos && longe(m) <= preco * PROXIMOS.margem).sort((a, b) => longe(a) - longe(b));
  return [...agrupar(perto, m => `${m.marca}|${m.modelo}`).values()].map(l => l[0]!).sort((a, b) => b.anuncios - a.anuncios || longe(a) - longe(b)).slice(0, PROXIMOS.quantos);
}

const EXPLICACOES: Record<NivelBase, string> = {
  alta: `${BASE_ALTA.carros} ou mais veículos, com ano e quilómetros próximos e preços pouco dispersos.`,
  media: 'Veículos suficientes para comparar, mas em menor número ou com preços mais dispersos.',
  baixa: `Menos de ${MINIMO_ANUNCIOS} veículos, preços muito dispersos, ou anos e quilómetros menos próximos.`,
};
export function avaliarBase(carros: number, p: Precos, passo: number, umModelo: boolean): { nivel: NivelBase; explicacao: string } {
  const dispersao = p.baixo > 0 ? p.alto / p.baixo : Infinity;
  const nivel: NivelBase = carros < MINIMO_ANUNCIOS || dispersao > DISPERSAO_MAXIMA || passo >= 3 ? 'baixa'
    : umModelo && carros >= BASE_ALTA.carros && dispersao <= BASE_ALTA.dispersao && passo <= BASE_ALTA.passo ? 'alta' : 'media';
  return { nivel, explicacao: EXPLICACOES[nivel] };
}

interface ParaDetalhar {
  entrada: EntradaAvaliacao; /** Todos os do modelo, em anos próximos. */ carros: VeiculoBruto[]; /** Os que dão o preço de mercado. */ parecidos: VeiculoBruto[];
  precos: Precos; criterio: Criterio; passo: number; recolha: string | null; proximos: ModeloProximo[];
}
/** O que os anúncios dizem além do preço. Nada aqui depende do preço que a pessoa escreveu. */
export function detalhar({ entrada: e, carros, parecidos, precos, criterio, passo, recolha, proximos }: ParaDetalhar): DetalheAvaliacao {
  const valores = parecidos.map(c => c.preco), abaixo = (v: number) => valores.filter(p => p < v).length;
  // Um pouco mais largo do que os parecidos, para haver carros em cada grupo.
  const largo = criterioDe(e, PASSOS_PARECIDOS[Math.max(passo, 2)]!);
  const vizinhos = carros.filter(c => c.ano !== null && c.km !== null && dentroDe(c.ano, largo.anoMin, largo.anoMax) && dentroDe(c.km, largo.kmMin, largo.kmMax));
  // Com vários modelos, ou anos muito diferentes, o preço de um distrito dizia que carros lá há e não quanto custam.
  const comparaveis = e.modelo !== null && (e.ano !== null || larguraAnos(e.anoMin, e.anoMax, Number(hoje().slice(0, 4))) < ANOS_INTERVALO_LARGO);
  const grupos = (chave: (c: VeiculoBruto) => string | null, maximo?: number) => (comparaveis ? precosPorGrupo(vizinhos, chave, maximo) : []);
  const concorrentes = e.operacao === 'vender' && e.km !== null ? parecidos.filter(c => c.preco < precos.mercado && c.km! < e.km!) : null;
  return {
    minimo: Math.min(...valores), maximo: Math.max(...valores),
    abaixo: { baixo: abaixo(precos.baixo), mercado: abaixo(precos.mercado), alto: abaixo(precos.alto) },
    vizinhos: { criterio: e.ano === null && e.km === null ? criterio : largo, carros: vizinhos.length },
    linha: e.modelo === null ? [] : linhaDosKm(vizinhos.map(c => ({ km: c.km!, preco: c.preco }))),
    pesos: e.modelo === null ? null : calcularPesos(carros, precos.mercado),
    combustiveis: grupos(c => c.combustivel), caixas: grupos(c => c.caixa), distritos: grupos(c => c.distrito, DISTRITOS_NO_RELATORIO),
    proximos,
    concorrentes: concorrentes && { quantos: concorrentes.length, carros: concorrentes.slice(0, CONCORRENTES_NO_RELATORIO).map(c => tratarVeiculo(c)) },
    base: { carros: parecidos.length, sites: new Set(parecidos.map(c => nomeOrigem(c.fonte, c.url))).size, recolha, ...avaliarBase(parecidos.length, precos, passo, e.modelo !== null) },
  };
}

/** O valor que mais se repete, e em que parte dos carros em que se sabe. */
function maisComum(l: (string | null)[]): MaisComum | null {
  const grupos = [...agrupar(l, x => x)].sort((a, b) => b[1].length - a[1].length), total = soma(grupos.map(([, g]) => g.length));
  return grupos[0] ? { nome: grupos[0][0], parte: Math.round(100 * grupos[0][1].length / total) } : null;
}
export function descreverModelo(carros: CarroDoPerfil[], umModelo: boolean): PerfilModelo | null {
  if (!carros.length) return null;
  const km = carros.flatMap(c => c.km ?? []);
  return {
    km: km.length ? mediana(km) : null, combustivel: maisComum(carros.map(c => c.combustivel)), caixa: maisComum(carros.map(c => c.caixa)), distrito: maisComum(carros.map(c => c.distrito)),
    pesos: umModelo ? calcularPesos(carros, mediana(carros.map(c => c.preco))) : null,
  };
}

/** Com o mesmo dinheiro, de que ano é cada modelo. O valor fica a meio dos preços dos modelos, arredondado a 500 €. */
export function compararMesmoValor(modelos: Pick<ModeloComparado, 'resumo' | 'porAno'>[]): (ModeloComparado['mesmoValor'])[] {
  const precos = modelos.flatMap(m => m.resumo.mediana ?? []);
  if (precos.length < 2) return modelos.map(() => null);
  const valor = Math.max(500, Math.round(soma(precos) / precos.length / 500) * 500), longe = (a: { mediana: number }) => Math.abs(a.mediana - valor);
  return modelos.map(({ porAno }) => {
    const perto = porAno.filter(a => a.anuncios >= MINIMO_POR_ANO && longe(a) <= valor * MARGEM_MESMO_VALOR).sort((a, b) => longe(a) - longe(b) || b.ano - a.ano)[0];
    return { valor, ano: perto?.ano ?? null, mediana: perto?.mediana ?? null };
  });
}
