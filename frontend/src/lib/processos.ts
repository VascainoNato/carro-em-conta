import type { Opcao, Tom } from "@/types/ecra.types";
import type { Acao, AcaoVista, Cartao, Coluna, ColunaQuadro, EstadoNoQuadro, EventoProcesso, MotivoPerda, Processo, VistaCartao, VistaEvento } from "@/types/processo.types";
import type { Sinal } from "@/types/notificacao.types";
import { formatarEuros, formatarQuando, formatarValor, plural } from "./formatar";
import { montarPontos, textoIva, textoLucro, textoPreco } from "./preco";

/** O que se lê numa coluna sem nada. */
export const VAZIAS: Record<Coluna, string> = {
  consultas: "As consultas novas aparecem aqui.",
  avaliacao: "Nenhuma à espera do gerente.",
  alteracoes: "Nenhuma por alterar.",
  aprovadas: "Nenhuma aprovada por seguir.",
  proposta: "Nenhuma proposta em curso.",
  concluidas: "Nenhuma concluída neste período.",
};
/** A coluna onde cada ação põe a consulta. Ao mover, é a que se escolheu. */
export const COLUNA_DA_ACAO: Record<Exclude<Acao, "mover">, Coluna> = { pedir: "avaliacao", devolver: "alteracoes", aceitar: "aprovadas", aprovar: "aprovadas", recusar: "concluidas", propor: "proposta", fechar: "concluidas", perder: "concluidas" };
export const ESTADOS: Record<EstadoNoQuadro, { nome: string; tom: Tom | null }> = {
  consulta: { nome: "Consulta", tom: null }, propria: { nome: "Em curso", tom: null }, avaliacao: { nome: "Em avaliação", tom: "atencao" }, alteracoes: { nome: "Alterações pedidas", tom: "atencao" }, aprovada: { nome: "Aprovada", tom: "bom" },
  proposta: { nome: "Proposta ao cliente", tom: null }, feito: { nome: "Negócio feito", tom: "bom" }, perdido: { nome: "Negócio perdido", tom: "mau" }, recusada: { nome: "Recusada", tom: "mau" },
};
/** O estado com o nome que a loja lhe deu, se o mudou. */
export const estadoDe = (estado: EstadoNoQuadro, passo?: string) => (passo ? { ...ESTADOS[estado], nome: passo } : ESTADOS[estado]);
export const MOTIVOS: Record<MotivoPerda, string> = {
  preco: "Preço", desistiu: "Cliente desistiu", "outro-lado": "Negócio feito noutro lado", "estado-carro": "Estado do veículo", financiamento: "Financiamento", "sem-resposta": "Sem resposta do cliente", outro: "Outro motivo",
};
export const OPCOES_MOTIVO: Opcao[] = [{ valor: "", rotulo: "Escolha o motivo" }, ...Object.entries(MOTIVOS).map(([valor, rotulo]) => ({ valor, rotulo }))];

/** O nome de cada ação. Voltar à proposta depois de concluída é desfazer. */
export function nomeDaAcao(acao: Acao, estado: EstadoNoQuadro): string {
  if (acao === "pedir") return estado === "consulta" ? "Pedir avaliação do gerente" : "Pedir nova avaliação";
  if (acao === "propor") return estado === "feito" || estado === "perdido" ? "Reabrir como proposta" : "Passar a proposta";
  return { aprovar: "Aprovar", devolver: "Pedir alterações", aceitar: "Aceitar alterações", recusar: "Recusar", fechar: "Negócio feito", perder: "Negócio perdido", mover: "Mover para outra coluna" }[acao];
}
/** O que acontece a seguir, para se escolher sem surpresas. */
export const EFEITOS: Record<Acao, string> = {
  pedir: "O gerente recebe um aviso e responde.", aprovar: "Quem fez a consulta recebe um aviso e pode avançar.", devolver: "Volta para quem fez a consulta, com o que quer alterar.", aceitar: "Fica aprovada com os valores que o gerente pediu.", recusar: "Fecha a consulta. Vai indicar o motivo.",
  propor: "Só muda de coluna. Nada é enviado ao cliente.", fechar: "Fecha a consulta. Vai indicar o preço final.", perder: "Fecha a consulta. Vai indicar o motivo.", mover: "Só muda de coluna.",
};
/** A cor e o sinal de cada ação, os mesmos das notificações. */
export const SINAIS_ACAO: Record<Acao, { sinal: Sinal; tom: Tom | null }> = {
  pedir: { sinal: "obrigacao", tom: null }, aprovar: { sinal: "livre", tom: "bom" }, devolver: { sinal: "perigo", tom: "atencao" }, aceitar: { sinal: "livre", tom: "bom" }, recusar: { sinal: "proibicao", tom: "mau" },
  propor: { sinal: "informacao", tom: null }, fechar: { sinal: "livre", tom: "bom" }, perder: { sinal: "proibicao", tom: "mau" }, mover: { sinal: "informacao", tom: null },
};
/** O que se vê logo no resultado: a decisão do gerente ou, sem ela, como acabou o negócio. O resto está em "Mudar estado". */
export const decisoesDe = (acoes: Acao[]): Acao[] => (acoes.includes("aprovar") ? ["aprovar", "devolver", "recusar"] as Acao[] : acoes.includes("fechar") ? ["fechar", "perder"] as Acao[] : []).filter((a) => acoes.includes(a));
export const chaveDaAcao = ({ acao, coluna }: Pick<AcaoVista, "acao" | "coluna">) => (coluna ? `${acao}:${coluna}` : acao);
/** Uma por ação e, para mover, uma por coluna. "colunas" traz os nomes da loja. */
export const acoesDe = ({ acoes, destinos, estado }: Processo, colunas: ColunaQuadro[]): AcaoVista[] => acoes.flatMap((acao): AcaoVista[] =>
  acao === "mover" ? destinos.flatMap((id) => { const c = colunas.find((x) => x.id === id); return c ? [{ acao, nome: `Mover para ${c.nome}`, coluna: id }] : []; }) : [{ acao, nome: nomeDaAcao(acao, estado) }]);

/** "há 5 min", "há 3 h" ou "há 12 dias". */
export function haQuanto(iso: string, agora: Date): string {
  const minutos = Math.max(0, Math.floor((agora.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutos < 1) return "agora mesmo";
  if (minutos < 60) return `há ${minutos} min`;
  return minutos < 1440 ? `há ${Math.floor(minutos / 60)} h` : `há ${plural(Math.floor(minutos / 1440), "dia", "dias")}`;
}

/** "vista" é a da lista de consultas: título, valor e ligação já prontos. */
export function montarCartao({ autor, processo: p, pedido }: Cartao, vista: Pick<VistaCartao, "id" | "numero" | "titulo" | "href" | "tipo" | "rotulo" | "valor" | "veredicto">, agora: Date, colunas: ColunaQuadro[]): VistaCartao {
  const { id, numero, titulo, href, tipo, rotulo, valor, veredicto } = vista;
  return {
    id, numero, titulo, href, tipo, rotulo, valor, veredicto, deCliente: !!pedido, autor: autor.nome, quando: haQuanto(p.desde, agora),
    notas: [
      ...(["proposta", "feito"].includes(p.estado) && !p.aprovada ? [{ texto: "Sem avaliação do gerente", tom: null }] : []),
      ...(p.acimaDoLimite !== null && !["feito", "perdido", "recusada"].includes(p.estado) ? [{ texto: `Limite do vendedor: ${formatarEuros(p.acimaDoLimite)}`, tom: "atencao" as const }] : []),
    ],
    desfecho: p.estado === "feito" ? { tom: "bom", mensagem: `Negócio feito: ${formatarValor(p.precoFinal!)}` } : p.estado === "perdido" ? { tom: "mau", mensagem: `Perdido: ${MOTIVOS[p.motivo!]}` } : p.estado === "recusada" ? { tom: "mau", mensagem: "Recusada pelo gerente" } : null,
    acoes: acoesDe(p, colunas),
  };
}

const FEZ: Record<Acao, string> = { pedir: "Avaliação pedida", devolver: "Alterações pedidas", aceitar: "Alterações aceites", aprovar: "Aprovada", recusar: "Recusada", propor: "Passou a proposta", fechar: "Negócio feito", perder: "Negócio perdido", mover: "Mudou de coluna" };
/** Só o que mudou, com o antes e o depois. */
function mudancasDe({ antes, depois, preco: indicado, pedido, agora }: EventoProcesso["dados"]): VistaEvento["mudancas"] {
  if (pedido) return montarPontos(pedido, agora ?? { preco: null, contas: null });
  const apresentar = indicado ? [{ rotulo: "Preço a apresentar", antes: null, depois: textoPreco(indicado) }] : [];
  if (!antes || !depois) return apresentar;
  const preco = (v: number | null) => (v === null ? "Sem valor" : formatarEuros(v));
  return [
    { rotulo: "Lucro pretendido", antes: textoLucro(antes), depois: textoLucro(depois) },
    { rotulo: "Reparações e despesas", antes: formatarValor(antes.reparacao), depois: formatarValor(depois.reparacao) },
    { rotulo: "IVA sobre a margem", antes: textoIva(antes.iva), depois: textoIva(depois.iva) },
    { rotulo: "Preço", antes: preco(antes.valor), depois: preco(depois.valor) },
  ].filter((m) => m.antes !== m.depois).concat(indicado?.de ? apresentar as never[] : []);
}
export const montarEvento = (e: EventoProcesso, agora: Date): VistaEvento => ({
  id: e.id, titulo: e.acao === "mover" && e.dados.para ? `Passou de ${e.dados.de ?? "outra coluna"} para ${e.dados.para}` : [FEZ[e.acao], e.dados.precoFinal !== undefined ? formatarValor(e.dados.precoFinal) : e.dados.motivo && MOTIVOS[e.dados.motivo]].filter(Boolean).join(": "),
  quem: e.quem ?? "Conta eliminada", quando: formatarQuando(e.quando, agora), mensagem: e.dados.eliminada ? `A coluna ${e.dados.de} foi eliminada do quadro.` : e.mensagem, mudancas: mudancasDe(e.dados),
});
