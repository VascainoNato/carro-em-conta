import type { EstadoStock, EnvioStock, Frequencia, ResumoGaragem, VistaViatura, VistaViaturaAberta, Viatura, ViaturaAberta, DiasParado } from "@/types/garagem.types";
import type { TipoLembrete } from "@/types/lembrete.types";
import type { Indicador, Opcao, Tom } from "@/types/ecra.types";
import type { Sinal } from "@/types/notificacao.types";
import { montarLinha } from "./escalas";
import { capitalizar, formatarData, formatarDiaMes, formatarEuros, formatarNumero, formatarQuando, formatarValor, nomeModelo, plural, textoAno, textoKm } from "./formatar";

/** Verde até aos 30 dias, amarelo até aos 90 e depois vermelho. O número de dias está sempre escrito. */
const TOM_DA_FASE: Tom[] = ["bom", "atencao", "atencao", "mau"];
export const AVISOS: Opcao<Frequencia | "">[] = [{ valor: "", rotulo: "Sem aviso" }, { valor: "semanal", rotulo: "Todas as semanas" }, { valor: "mensal", rotulo: "Todos os meses" }, { valor: "trimestral", rotulo: "De três em três meses" }];
const PRAZOS: Record<TipoLembrete, string> = { iuc: "Pagar o IUC até", inspecao: "Inspeção até", seguro: "Renovação do seguro" };
const dias = (n: number) => plural(n, "dia", "dias");

export function montarViatura(v: Viatura): VistaViatura {
  const { primeiro: a, atual: b, contas } = v, carro = nomeModelo(v), diferenca = a && b && a.dia !== b.dia ? b.mercado - a.mercado : null;
  return {
    id: v.id, titulo: v.nome ?? carro,
    detalhe: [v.nome && carro, textoAno(v).replace(/^de /, ""), textoKm(v), v.combustivel && capitalizar(v.combustivel), v.caixa && capitalizar(v.caixa)].filter(Boolean).join(" · "),
    preco: b && formatarEuros(b.mercado),
    mudanca: diferenca === null ? null : { sentido: diferenca > 0 ? "subiu" : diferenca < 0 ? "desceu" : "igual", texto: diferenca ? `${diferenca > 0 ? "Subiu" : "Desceu"} ${formatarEuros(Math.abs(diferenca))} desde ${formatarDiaMes(a!.dia)}` : `Igual a ${formatarDiaMes(a!.dia)}` },
    parado: contas && { dias: dias(contas.dias), texto: contas.dias ? `Há ${dias(contas.dias)} no stand` : "Entrou hoje no stand", tom: TOM_DA_FASE[contas.fase] },
  };
}

/** As contas do stand, linha a linha. Só aparecem as que se podem fazer. */
function contasDe({ contas: c, loja: l, atual }: Viatura): VistaViaturaAberta["contas"] {
  if (!c || !l) return [];
  const linha = (rotulo: string, n: number | null, resultado?: boolean) => (n === null ? [] : [{ rotulo, valor: formatarValor(n), ...(resultado && { resultado }) }]);
  return [
    { rotulo: "Entrou no stand", valor: formatarData(l.entradaEm) },
    ...linha("Preço anunciado", l.anunciado), ...linha("Preço de mercado", atual && atual.mercado), ...linha("Preço que mantém o lucro pretendido", c.precoComLucro, true),
    ...(l.custoDia ? [{ rotulo: `Custo de estar parado (${formatarValor(l.custoDia)} por dia)`, valor: formatarValor(c.custoParado) }] : []),
    ...(c.desvalorizacao ? linha(c.desvalorizacao > 0 ? "Descida do preço de mercado" : "Subida do preço de mercado", Math.abs(c.desvalorizacao)) : []),
    ...linha("Lucro previsto na entrada", c.lucroEntrada), ...linha("Lucro previsto hoje", c.lucroHoje, true),
    ...(c.lucroPerdido ? linha(c.lucroPerdido > 0 ? "Lucro perdido desde a entrada" : "Lucro ganho desde a entrada", Math.abs(c.lucroPerdido)) : []),
  ];
}
export function montarAberta(v: ViaturaAberta): VistaViaturaAberta {
  const pontos = v.valores.flatMap((x) => (x.mercado === null ? [] : [{ id: x.dia, rotulo: formatarDiaMes(x.dia), valor: x.mercado, detalhe: plural(x.anuncios, "anúncio", "anúncios") }]));
  const l = v.loja, falta = l && [l.precoCompra === null && "o preço de compra", l.objetivo === null && "o lucro pretendido"].filter(Boolean).join(" e ");
  return {
    ...montarViatura(v), linha: montarLinha(pontos),
    nota: !pontos.length ? "Ainda não há veículos semelhantes suficientes para dar um preço. Voltamos a ver todas as semanas." : pontos.length < 2 ? "A evolução aparece a partir do segundo valor. Medimos o preço todas as semanas." : "Medimos o preço todas as semanas, com os veículos semelhantes à venda.",
    aviso: v.aviso ? `Aviso do preço: ${AVISOS.find((a) => a.valor === v.aviso)!.rotulo.toLowerCase()}.` : "Sem aviso do preço.",
    contas: contasDe(v), faltam: falta ? `Indique ${falta} para ver as contas do lucro.` : l && l.despesas === null ? "Sem contar as despesas." : null,
    prazos: v.lembretes.tipos.length ? v.lembretes.proximos.map((p) => ({ rotulo: PRAZOS[p.tipo], valor: formatarData(p.dia) })) : null,
  };
}

export function montarResumoGaragem(r: ResumoGaragem): Indicador[] {
  const l = r.loja;
  return [
    { id: "carros", rotulo: "Veículos", valor: formatarNumero(r.total), detalhe: `A garagem leva ${formatarNumero(r.maximo)}` },
    { id: "valor", rotulo: "Preço de mercado, no total", valor: r.comValor ? formatarEuros(r.valor) : "Sem preço", detalhe: r.comValor < r.total ? `Com ${plural(r.comValor, "veículo", "veículos")} em ${formatarNumero(r.total)}` : undefined },
    ...(l ? [
      { id: "parado", rotulo: "Custo de estarem parados", valor: formatarValor(l.custoParado), detalhe: "Com o custo por dia que indicou" },
      { id: "lucro", rotulo: l.lucroPerdido !== null && l.lucroPerdido < 0 ? "Lucro ganho desde a entrada" : "Lucro perdido desde a entrada", valor: l.lucroPerdido === null ? "Sem dados" : formatarValor(Math.abs(l.lucroPerdido)), detalhe: l.lucroPerdido === null ? "Faltam os preços de compra" : `Em ${plural(l.comLucro, "veículo", "veículos")}` },
    ] : []),
  ];
}
/** Cada opção já diz quantos carros mostra. */
export function filtrosParado({ total, loja }: ResumoGaragem): Opcao<DiasParado>[] {
  if (!loja) return [];
  const desde = (f: number) => formatarNumero(loja.fases.slice(f).reduce((a, b) => a + b, 0));
  return [{ valor: "", rotulo: `Todos (${formatarNumero(total)})` }, ...(["30", "60", "90"] as const).map((valor, i) => ({ valor, rotulo: `${valor} dias ou mais (${desde(i + 1)})` }))];
}

const ESTADOS: Record<EstadoStock, { estado: string; sinal: Sinal }> = { recebido: { estado: "Recebido", sinal: "informacao" }, tratamento: { estado: "Em tratamento", sinal: "perigo" }, concluido: { estado: "Concluído", sinal: "livre" } };
export const montarEnvio = (e: EnvioStock, agora: Date) => ({ id: e.id, nome: e.nome, ...ESTADOS[e.estado], detalhe: [e.pessoa && `Enviado por ${e.pessoa}`, formatarQuando(e.criadoEm, agora)].filter(Boolean).join(" · ") });
export const STOCK_MAXIMO = 4 * 1024 * 1024;
/** A API volta a conferir, e também lê o que está dentro do ficheiro. */
export const erroDoFicheiro = (f: Pick<File, "name" | "size">) => (!/\.(xlsx|csv|zip)$/i.test(f.name) ? "Escolha um ficheiro XLSX, CSV ou ZIP." : f.size > STOCK_MAXIMO ? "O ficheiro tem mais de 4 MB." : !f.size ? "O ficheiro está vazio." : null);
