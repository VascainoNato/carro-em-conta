import { marcasEixo, montarBarras, posicao } from "@/lib/escalas";
import { capitalizar, comAno, formatarContas, formatarData, formatarEuros, formatarKm, formatarNumero, formatarValor, nomeFonte, nomeModelo, plural, textoAno, textoKm } from "@/lib/formatar";
import { LUZES, TONS } from "@/lib/tons";
import { anuncios } from "@/lib/vistaMercado";
import type { Avaliacao, DetalheAvaliacao, EntradaAvaliacao } from "@/types/avaliacao.types";
import type { GrupoPreco, MaisComum, ModeloComparado } from "@/types/mercado.types";
import type { ContasPartilha } from "@/types/partilha.types";
import type { DetalheCarro, DetalheComparacao, MarcaEixo, VistaBase, VistaBloco, VistaCascata, VistaConclusao, VistaFacto, VistaIdades, VistaPesos, VistaEstrada, VistaQuadro, VistaRegua, VistaResumo } from "@/types/relatorio.types";
import type { Simulacao } from "@/types/simulacao.types";

/** Aqui só entram factos com números dos anúncios. O TabelAuto compara e não faz recomendações: há um teste que lê estes textos. */
type PrecoDoCarro = { rotulo: string; valor: number } | null;
const NIVEIS = { alta: "Alta", media: "Média", baixa: "Baixa" };
const lucroOuPrejuizo = (n: number) => `${n < 0 ? "o prejuízo é" : "o lucro é"} de ${formatarEuros(Math.abs(n))}`;
const percentagem = (n: number) => `${String(Math.round(n * 1000) / 10).replace(".", ",")}%`;
const juntar = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`);

/** Cada quarto dos carros ocupa um quarto da estrada. Assim, um só carro muito caro não esmaga as outras marcas. */
export function montarRegua(p: NonNullable<Avaliacao["precos"]>, d: Pick<DetalheAvaliacao, "minimo" | "maximo">, carro: PrecoDoCarro): VistaRegua {
  const valores = [d.minimo, p.baixo, p.mercado, p.alto, d.maximo], rotulos = ["O mais barato", "Preço baixo", "Preço de mercado", "Preço alto", "O mais caro"];
  const onde = (v: number) => {
    const i = Math.max(0, valores.findLastIndex((x, j) => j < 4 && x <= v));
    return 25 * i + posicao(v, valores[i], valores[i + 1]) / 4;
  };
  const fora = !carro ? "" : carro.valor < d.minimo ? " Fica abaixo de todos os veículos comparados." : carro.valor > d.maximo ? " Fica acima de todos os veículos comparados." : "";
  return {
    marcas: valores.map((v, i) => ({ id: rotulos[i], rotulo: rotulos[i], valor: formatarEuros(v), x: 25 * i, ...(LUZES[i - 1] && { tom: LUZES[i - 1] }) })),
    carro: carro && { rotulo: carro.rotulo, valor: formatarValor(carro.valor), x: carro.valor <= d.minimo ? 0 : carro.valor >= d.maximo ? 100 : onde(carro.valor) },
    legenda: `Entre duas marcas está um quarto dos veículos.${fora}`,
  };
}

function factosDoCarro(e: EntradaAvaliacao, a: Avaliacao, s: Simulacao | null, quantos: number): VistaFacto[] {
  const d = a.detalhe, p = a.precos, c = s?.cenarios, maior = c?.vendas.at(-1);
  if (!d || !p) return [];
  const [semLucro, comBaixa] = c && maior ? [
    `O lucro é zero se o veículo for vendido por ${formatarEuros(c.semLucro)}${c.comMaximo ? ", com a compra pelo preço máximo" : ""}.`,
    { texto: `Com a venda ${percentagem(maior.abaixo)} abaixo do preço de mercado, ${lucroOuPrejuizo(maior.lucro)}.`, tom: maior.lucro < 0 ? "mau" as const : "bom" as const }] : [];
  const extremos = [...d.distritos].sort((x, y) => x.mediana - y.mediana), [barato, caro] = [extremos[0], extremos.at(-1)];
  const [pares, com] = d.caixas.length > 1 ? [d.caixas, "caixa "] : [d.combustiveis, ""];
  return [
    semLucro, comBaixa,
    `Os ${formatarNumero(a.parecidos)} veículos comparados custam entre ${formatarEuros(d.minimo)} e ${formatarEuros(d.maximo)}. Metade está entre ${formatarEuros(p.baixo)} e ${formatarEuros(p.alto)}.`,
    d.pesos && (d.pesos.porAno === null ? `Neste modelo, cada 10.000 km a mais tiram cerca de ${formatarEuros(d.pesos.por10Mil)} ao preço.` : `Neste modelo, cada ano a mais tira cerca de ${formatarEuros(d.pesos.porAno)} ao preço, e cada 10.000 km tiram cerca de ${formatarEuros(d.pesos.por10Mil)}.`),
    e.operacao === "vender" && d.concorrentes && d.concorrentes.quantos > 0 && (d.concorrentes.quantos === 1 ? "1 veículo comparado custa menos do que o preço de mercado e tem menos quilómetros do que este." : `${formatarNumero(d.concorrentes.quantos)} veículos comparados custam menos do que o preço de mercado e têm menos quilómetros do que este.`),
    pares.length > 1 && `Preço mediano de veículos próximos: ${juntar(pares.slice(0, 3).map((g) => `${formatarEuros(g.mediana)} (${com}${capitalizar(g.nome).toLowerCase()})`))}.`,
    barato && caro && barato !== caro && barato.mediana < caro.mediana && `Dos distritos com mais veículos, o preço mediano mais baixo está em ${barato.nome} (${formatarEuros(barato.mediana)}) e o mais alto em ${caro.nome} (${formatarEuros(caro.mediana)}).`,
  ].flatMap((f) => (!f ? [] : typeof f === "string" ? [{ texto: f }] : [f])).slice(0, quantos);
}

const montarBase = ({ carros, sites, recolha, nivel, explicacao }: DetalheAvaliacao["base"]): VistaBase => ({
  nivel: NIVEIS[nivel], explicacao, texto: `${plural(carros, "veículo", "veículos")} de ${plural(sites, "site", "sites")}${recolha ? `, com os anúncios de ${formatarData(recolha)}` : ""}.`,
});

const fora = (diferenca: number, do_: string, escrever: (n: number) => string) => (diferenca === 0 ? `igual ao ${do_}` : `${escrever(Math.abs(diferenca))} ${diferenca > 0 ? "acima" : "abaixo"} do ${do_}`);
/** A resposta numa frase, com a luz do semáforo. Diz onde fica o preço, e não o que fazer. */
function montarConclusao(e: EntradaAvaliacao, a: Avaliacao, carro: PrecoDoCarro, s: Simulacao | null): VistaConclusao | null {
  const p = a.precos;
  if (!p) return null;
  const doMercado = (preco: number) => fora((preco - p.mercado) / p.mercado, "preço de mercado", percentagem);
  if (s?.veredicto && carro) {
    const { codigo, mensagem } = s.veredicto, indicado = carro.valor !== s.valor;
    return { tom: TONS[codigo], titulo: mensagem, texto: `O ${carro.rotulo.toLowerCase()} é de ${formatarValor(carro.valor)}, ${indicado ? fora(carro.valor - s.valor, s.rotulo.toLowerCase(), formatarValor) : doMercado(carro.valor)}.` };
  }
  if (s || !a.analise || !carro) return null;
  const { codigo, mensagem, total } = a.analise;
  return { tom: TONS[codigo], titulo: mensagem, texto: `${e.operacao === "vender" ? "O seu preço é de" : e.reparacao ? "Com as reparações, este veículo fica por" : "Este veículo custa"} ${formatarValor(total)}, ${doMercado(total)}.` };
}

/** O que se vê no site e no princípio do PDF. */
export const montarResumoMercado = (e: EntradaAvaliacao, a: Avaliacao, carro: PrecoDoCarro, s: Simulacao | null = null): VistaResumo => {
  const conclusao = montarConclusao(e, a, carro, s);
  return {
    conclusao, factos: factosDoCarro(e, a, s, conclusao ? 4 : 5), regua: a.detalhe && a.precos ? montarRegua(a.precos, a.detalhe, carro) : null, base: a.detalhe ? montarBase(a.detalhe.base) : null,
  };
};

/** De "8.000 €" a "12.000 €", com marcas redondas. Devolve também os limites, para os pontos usarem a mesma escala. */
export function eixo(valores: number[], escrever: (n: number) => string, quantas = 4): { marcas: MarcaEixo[]; onde: (v: number) => number } {
  const m = marcasEixo(Math.min(...valores), Math.max(...valores), quantas), onde = (v: number) => posicao(v, m[0], m.at(-1)!);
  return { marcas: m.map((v) => ({ rotulo: escrever(v), pos: onde(v) })), onde };
}

/** Um ponto por anúncio só se lê com poucos carros. */
const ANUNCIOS_NA_ESTRADA = 12;
function montarEstrada(e: EntradaAvaliacao, d: DetalheAvaliacao, carro: PrecoDoCarro): VistaEstrada | null {
  const antigos = d.pontos && d.pontos.length <= ANUNCIOS_NA_ESTRADA ? [...d.pontos].sort((a, b) => a.km - b.km).map((p) => ({ km: p.km, mediana: p.preco, anuncios: 1 })) : [];
  const linha = d.linha ?? antigos;
  if (linha.length < 2) return null;
  // Os pontos ficam à mesma distância, cada um com os seus km por baixo: assim leem-se todos, mesmo quando há muitos carros com km parecidos.
  const lugar = (i: number) => (100 * i) / (linha.length - 1), kms = linha.map((p) => p.km);
  const x = (km: number) => {
    const i = Math.min(kms.length - 2, Math.max(0, kms.findLastIndex((k) => k <= km)));
    return lugar(i) + posicao(km, kms[i], kms[i + 1]) / (linha.length - 1);
  };
  const valores = [...linha.map((p) => p.mediana), ...(carro ? [carro.valor] : [])], folga = (Math.max(...valores) - Math.min(...valores)) * 0.12;
  const y = eixo([Math.max(0, Math.min(...valores) - folga), Math.max(...valores) + folga], formatarEuros, 5);
  const { criterio: c, carros } = d.vizinhos, menos = Math.min(...linha.map((p) => p.anuncios)), mais = Math.max(...linha.map((p) => p.anuncios));
  const ponto = mais === 1 ? "Cada ponto é um anúncio." : `Cada ponto é o preço mediano de ${menos === mais ? mais : `${menos} a ${mais}`} veículos com quilómetros próximos.`;
  return {
    titulo: "O preço ao longo dos quilómetros", legenda: `${plural(carros, "veículo", "veículos")} ${[textoAno(c), textoKm(c)].filter(Boolean).join(", ")}. ${ponto}`,
    pontos: linha.map((p, i) => ({ x: lugar(i), y: y.onde(p.mediana), valor: formatarEuros(p.mediana) })),
    carro: e.km === null ? null : { x: x(e.km), y: carro && y.onde(carro.valor), rotulo: carro ? `${carro.rotulo}: ${formatarValor(carro.valor)}` : formatarKm(e.km) },
    eixoX: linha.map((p, i) => ({ rotulo: formatarKm(Math.round(p.km / 100) * 100), pos: lugar(i) })), eixoY: y.marcas,
  };
}

const montarPesos = ({ pesos: p }: DetalheAvaliacao): VistaPesos | null => p && {
  titulo: "Quanto pesam o ano e os quilómetros", legenda: `Diferença média de preço entre ${formatarNumero(p.carros)} veículos deste modelo, à volta do preço de mercado.`,
  valores: [...(p.porAno === null ? [] : [{ rotulo: "Um ano mais antigo", valor: `−${formatarEuros(p.porAno)}` }]), { rotulo: "Com mais 10.000 km", valor: `−${formatarEuros(p.por10Mil)}` }],
};

function montarGrupos(d: DetalheAvaliacao): VistaBloco[] {
  const quais = [textoAno(d.vizinhos.criterio), textoKm(d.vizinhos.criterio)].filter(Boolean).join(", ");
  const bloco = (titulo: string, l: GrupoPreco[], escrever: (n: string) => string): VistaBloco[] => (l.length < 2 ? [] : [{
    titulo, legenda: `Veículos ${quais}.`,
    barras: montarBarras(l.map((g) => ({ id: g.nome, rotulo: escrever(g.nome), valor: g.mediana, detalhe: anuncios(g.anuncios) })), "nenhuma").map((b) => ({ ...b, valor: `${b.valor} · ${b.detalhe}` })),
  }]);
  return [...bloco("Preço mediano por combustível", d.combustiveis, capitalizar), ...bloco("Preço mediano por caixa", d.caixas, capitalizar), ...bloco("Preço mediano por distrito", d.distritos, (n) => n)];
}

function montarQuadros(e: EntradaAvaliacao, a: Avaliacao, d: DetalheAvaliacao): VistaQuadro[] {
  const p = a.precos!, vender = e.operacao === "vender", { concorrentes: c, proximos } = d, quadros: VistaQuadro[] = [];
  if (vender) quadros.push({
    titulo: "Veículos mais baratos em cada preço", legenda: `Dos ${formatarNumero(a.parecidos)} veículos comparados, quantos custam menos do que cada preço.`, cabecas: ["Preço de anúncio", "Valor", "Mais baratos"],
    linhas: ([["Preço baixo", p.baixo, d.abaixo.baixo], ["Preço de mercado", p.mercado, d.abaixo.mercado], ["Preço alto", p.alto, d.abaixo.alto]] as const).map(([r, v, n]) => ({ celulas: [r, formatarEuros(v), `${formatarNumero(n)} de ${formatarNumero(a.parecidos)}`] })),
  });
  if (vender && c?.carros.length) quadros.push({
    titulo: "Mais baratos e com menos quilómetros", legenda: `${c.quantos === 1 ? "1 veículo custa" : `${formatarNumero(c.quantos)} veículos custam`} menos do que o preço de mercado, com menos quilómetros do que este.${c.quantos > c.carros.length ? ` Aqui estão os ${c.carros.length} mais semelhantes.` : ""}`,
    cabecas: ["Veículo", "Preço", "Site"], linhas: c.carros.map((x) => ({ celulas: [[x.ano, formatarKm(x.km ?? 0)].filter(Boolean).join(" · "), formatarEuros(x.preco), nomeFonte(x.fonte)] })),
  });
  if (proximos.length) quadros.push({
    titulo: "Outros veículos com preço de mercado próximo", legenda: "Modelos com um preço mediano até 5% acima ou abaixo, com qualquer quilometragem. Só se compara o preço: podem ser de outro tamanho ou categoria.",
    cabecas: ["Modelo", "Preço mediano", "Km medianos", "À venda"], linhas: proximos.map((m) => ({ celulas: [comAno(nomeModelo(m), m), formatarEuros(m.mediana), m.km === null ? "Sem dados" : formatarKm(m.km), formatarNumero(m.anuncios)] })),
  });
  return quadros;
}

/** As contas da API, em que cada parcela começa onde a anterior acabou. Ao passar abaixo de zero, já não há barras que o mostrem. */
export function montarCascata(s: Simulacao, nota: string | null): VistaCascata | null {
  const linhas = s.contas.filter((c, i) => i === 0 || c.tipo === "resultado" || c.valor !== 0), textos = formatarContas(linhas.map((c) => c.valor));
  let ate = 0;
  const passos = linhas.map((c, i) => {
    const total = i === 0 || c.tipo === "resultado", de = total ? 0 : ate;
    ate = total ? c.valor : ate + c.valor;
    return { rotulo: c.rotulo.replace("Mediana anunciada", "Preço de mercado"), valor: textos[i], de: Math.min(de, ate), a: Math.max(de, ate), total };
  });
  const maximo = Math.max(...passos.map((p) => p.a));
  if (maximo <= 0 || passos.some((p) => p.de < 0)) return null;
  return { titulo: "As contas, passo a passo", nota, passos: passos.map(({ de, a, ...p }) => ({ ...p, inicio: posicao(de, 0, maximo), largura: posicao(a - de, 0, maximo) })) };
}

function montarCenarios({ cenarios: c }: Simulacao, contas: ContasPartilha): VistaQuadro | null {
  if (!c) return null;
  const custo = c.comMaximo ? `a compra pelo preço máximo, ${formatarEuros(c.custo)}` : `${contas.operacao === "comprar" ? "a compra pelo preço pedido" : "o preço pago"}, ${formatarValor(c.custo)}`;
  return {
    titulo: "O lucro em cada preço de venda", legenda: `Com ${custo}, e as mesmas despesas${contas.iva ? " e IVA" : ""}. O lucro é zero com a venda por ${formatarEuros(c.semLucro)}.`, cabecas: ["Preço de venda", "Valor", "Lucro"],
    linhas: c.vendas.map((v) => ({ celulas: [v.abaixo ? `${percentagem(v.abaixo)} abaixo` : contas.mediana ? "Preço indicado por si" : "Preço de mercado", formatarEuros(v.venda), formatarEuros(v.lucro)], ...(v.lucro < 0 && { tom: "mau" as const }) })),
  };
}

/** Os blocos que só vão no PDF. Uma consulta antiga só tem as contas. */
export function detalharCarro(e: EntradaAvaliacao, a: Avaliacao, contas: ContasPartilha | null, s: Simulacao | null, carro: PrecoDoCarro = null, lucro: string | null = null): DetalheCarro {
  const d = a.precos ? a.detalhe : null;
  return {
    cascata: s && montarCascata(s, lucro), cenarios: s && contas ? montarCenarios(s, contas) : null,
    estrada: d ? montarEstrada(e, d, carro) : null, pesos: d ? montarPesos(d) : null, grupos: d ? montarGrupos(d) : [], quadros: d ? montarQuadros(e, a, d) : [],
  };
}

/* ---------- Comparação ---------- */
const comum = (m: MaisComum | null | undefined) => (m ? `${capitalizar(m.nome)} (${m.parte}%)` : null);

export function factosDaComparacao(modelos: ModeloComparado[], nomes: string[]): VistaFacto[] {
  const com = <T,>(ler: (m: ModeloComparado) => T | null | undefined) => modelos.flatMap((m, i) => { const v = ler(m); return v === null || v === undefined ? [] : [{ nome: nomes[i], v }]; });
  const todos = <T,>(l: T[]) => l.length === modelos.length, km = com((m) => m.perfil?.km).sort((a, b) => a.v - b.v), pesos = com((m) => m.perfil?.pesos?.por10Mil), valor = modelos.find((m) => m.mesmoValor)?.mesmoValor?.valor, anos = com((m) => m.mesmoValor?.ano);
  return [
    valor && anos.length > 1 && `Por cerca de ${formatarEuros(valor)}, o ano com o preço mais próximo é ${juntar(anos.map((x) => `${x.v} (${x.nome})`))}.`,
    todos(km) && km.length > 1 && km[0].v < km.at(-1)!.v && `O ${km[0].nome} é o que tem menos quilómetros à venda: ${juntar(km.map((x) => `${formatarKm(x.v)} (${x.nome})`))}, em mediana.`,
    todos(pesos) && `Cada 10.000 km a mais tiram ao preço cerca de ${juntar(pesos.map((x) => `${formatarEuros(x.v)} (${x.nome})`))}.`,
  ].filter((f) => !!f).map((texto) => ({ texto: String(texto) }));
}

/** Anos com carros suficientes para o preço dizer alguma coisa. */
const MINIMO_NUM_ANO = 3, ANOS_NA_LINHA = 15;
function montarIdades(modelos: ModeloComparado[], nomes: string[]): VistaIdades | null {
  const ultimo = Math.max(...modelos.flatMap((m) => m.porAno.map((a) => a.ano)));
  const series = modelos.map((m) => m.porAno.filter((a) => a.anuncios >= MINIMO_NUM_ANO && a.ano > ultimo - ANOS_NA_LINHA));
  const todos = series.flat();
  if (series.some((l) => l.length < 2)) return null;
  const anos = todos.map((a) => a.ano), de = Math.min(...anos), ate = Math.max(...anos), passo = Math.max(1, Math.ceil((ate - de) / 7)), y = eixo([0, ...todos.map((a) => a.mediana)], formatarEuros, 5);
  return {
    titulo: "O preço ao longo dos anos", legenda: `Preço mediano de cada ano, com qualquer quilometragem. Só entram os anos com ${MINIMO_NUM_ANO} ou mais veículos.`,
    linhas: series.map((l, i) => ({ id: String(i), nome: nomes[i], pontos: l.map((a) => ({ x: posicao(a.ano, de, ate), y: y.onde(a.mediana) })) })),
    eixoX: Array.from({ length: Math.floor((ate - de) / passo) + 1 }, (_, i) => ({ rotulo: String(de + i * passo), pos: posicao(de + i * passo, de, ate) })), eixoY: y.marcas,
  };
}

export function detalharComparacao(modelos: ModeloComparado[], nomes: string[]): DetalheComparacao {
  const linha = (rotulo: string, ler: (m: ModeloComparado) => string | null) => ({ rotulo, valores: modelos.map(ler) });
  const valor = modelos.find((m) => m.mesmoValor)?.mesmoValor?.valor, recolha = modelos.find((m) => m.meta.ultimaRecolha)?.meta.ultimaRecolha;
  return {
    idades: montarIdades(modelos, nomes),
    linhas: [
      linha("Quilómetros medianos", (m) => (typeof m.perfil?.km === "number" ? formatarKm(m.perfil.km) : null)),
      linha("Diferença por mais 10.000 km", (m) => (m.perfil?.pesos ? `−${formatarEuros(m.perfil.pesos.por10Mil)}` : null)),
      linha("Combustível mais comum", (m) => comum(m.perfil?.combustivel)), linha("Caixa mais comum", (m) => comum(m.perfil?.caixa)), linha("Distrito com mais veículos", (m) => comum(m.perfil?.distrito)),
    ].filter((l) => l.valores.some((v) => v !== null)).map((l) => ({ ...l, valores: l.valores.map((v) => v ?? "Sem dados") })),
    mesmoValor: valor ? {
      titulo: `Com cerca de ${formatarEuros(valor)}`, legenda: "O ano de cada modelo com o preço mediano mais próximo deste valor, que fica a meio dos preços comparados.", cabecas: ["Modelo", "Ano", "Preço mediano"],
      linhas: modelos.map((m, i) => ({ celulas: [nomes[i], m.mesmoValor?.ano ? String(m.mesmoValor.ano) : "Nenhum ano próximo", m.mesmoValor?.mediana ? formatarEuros(m.mesmoValor.mediana) : "—"] })),
    } : null,
    base: recolha ? `Comparação com ${juntar(modelos.map((m, i) => `${anuncios(m.resumo.anuncios)} (${nomes[i]})`))}. Última recolha: ${formatarData(recolha)}.` : null,
  };
}
