import type { Consulta } from "./consulta.types";
import type { Simulacao, UnidadeObjetivo } from "./simulacao.types";

/** O percurso de uma consulta na loja. "consulta" é ainda não ter começado (ver backend/PROCESSOS.md). */
/** "propria" é estar numa coluna criada pela loja. */
export type EstadoProcesso = "propria" | "avaliacao" | "alteracoes" | "aprovada" | "proposta" | "feito" | "perdido" | "recusada";
export type EstadoNoQuadro = "consulta" | EstadoProcesso;
export type Coluna = "consultas" | "avaliacao" | "alteracoes" | "aprovadas" | "proposta" | "concluidas";
export type Acao = "pedir" | "devolver" | "aceitar" | "aprovar" | "recusar" | "propor" | "fechar" | "perder" | "mover";
export type MotivoPerda = "preco" | "desistiu" | "outro-lado" | "estado-carro" | "financiamento" | "sem-resposta" | "outro";

export interface CorrecaoContas { objetivo: number; objetivoEm?: UnidadeObjetivo; reparacao: number; iva: boolean }
export type ContasEmUso = CorrecaoContas & { valor: number | null };
/** Um preço para apresentar ao cliente. "de" a null é um preço certo; com ele, é um intervalo. */
export interface Preco { de: number | null; ate: number }
/** O que o gerente pede para alterar: só os pontos que escolheu. Os dois últimos são texto. */
export interface Pontos { preco?: Preco; lucro?: Pick<CorrecaoContas, "objetivo" | "objetivoEm">; reparacao?: number; iva?: boolean; carro?: string; outro?: string }
export type Ponto = keyof Pontos;
/** Como estava tudo quando o gerente fez o pedido. */
export interface Agora { preco: Preco | null; contas: ContasEmUso | null }
export type PedidoAcao = { versao: number; acao: Acao; mensagem?: string | null; contas?: CorrecaoContas | null; valor?: number | null; /** O extremo de baixo do que se aprova. */ minimo?: number | null; posicao?: Preco | null; pedido?: Pontos; precoFinal?: number; motivo?: MotivoPerda; /** O id da coluna, ao mover. */ coluna?: string };

export interface Processo {
  estado: EstadoNoQuadro; /** 0 se ainda não começou. */ versao: number; desde: string; aprovada: boolean; precoFinal: number | null; motivo: MotivoPerda | null;
  /** O preço que quem a fez quer apresentar. */ posicao: Preco | null; /** O extremo de baixo do que foi aprovado. */ minimo: number | null; /** O que o gerente pediu, enquanto espera resposta. */ pedido: Pontos | null;
  /** O limite de quem a fez, quando a compra o passa. */ acimaDoLimite: number | null;
  /** O que esta pessoa pode fazer agora. Quem decide é a API. */ acoes: Acao[]; /** Para que colunas a pode mover sem mais dados. */ destinos: string[];
  /** O nome que a loja deu à coluna, se não for o de origem. */ passo?: string; /** Só nas colunas da loja. */ coluna: string | null;
}
/** O id é a chave, nas de origem, ou o uuid, nas que a loja criou. */
export interface ColunaQuadro { id: string; origem: Coluna | null; nome: string; ativa: boolean; total: number }
export interface QuadroLoja { versao: number; colunas: ColunaQuadro[] }
/** As colunas que ficam, pela ordem. "destinos" diz para onde vão as consultas das que saem. */
export interface PedidoQuadro { versao: number; colunas: { id: string | null; nome: string }[]; destinos: Record<string, string> }
export interface Cartao { consulta: Consulta; autor: { id: string; nome: string }; processo: Processo; /** O pedido de cliente a que responde. */ pedido: string | null }
export interface EventoProcesso { id: number; acao: Acao; quem: string | null; quando: string; mensagem: string | null; dados: { preco?: Preco; pedido?: Pontos; agora?: Agora; antes?: ContasEmUso; depois?: ContasEmUso; precoFinal?: number; motivo?: MotivoPerda; /** Os nomes das colunas nesse dia. */ de?: string; para?: string; eliminada?: boolean } }
export interface DetalheProcesso extends Cartao { propria: boolean; valorInicial: number | null; contas: ContasEmUso | null; profissional: boolean; /** Se dela pode sair uma proposta ao cliente, e dentro de que preços. */ proposta: { pode: "sim" | "por-aprovar" | "nao"; /** O que a loja faz com este cliente. */ operacao: "comprar" | "vender"; /** As contas são do outro lado do negócio, como as de comprar o veículo que depois lhe vende: não dão limites à proposta. */ outrasContas: boolean; maximo: number | null; minimo: number | null; aprovado: Preco | null }; eventos: EventoProcesso[] }
export type ContasRefeitas = Pick<Simulacao, "valor" | "rotulo" | "veredicto" | "lucro">;

/** "coluna" é o destino, ao mover. */
export interface AcaoVista { acao: Acao; nome: string; coluna?: string }
export interface VistaCartao {
  id: string; numero: string; titulo: string; href: string; tipo: import("./consulta.types").TipoConsulta; autor: string; quando: string;
  rotulo: string; valor: string; /** Responde a um pedido de cliente. */ deCliente: boolean; veredicto: { tom: import("./ecra.types").Tom; mensagem: string } | null; /** O que convém saber antes de abrir. */ notas: { texto: string; tom: import("./ecra.types").Tom | null }[];
  /** Como terminou. */ desfecho: { tom: import("./ecra.types").Tom; mensagem: string } | null; acoes: AcaoVista[];
}
export interface VistaEvento { id: number; titulo: string; quem: string; quando: string; mensagem: string | null; mudancas: VistaMudanca[] }
/** "antes" a null: não há valor anterior para comparar. */
export interface VistaMudanca { rotulo: string; antes: string | null; depois: string }
/** Um preço visto pela loja. Null no que não deu para calcular. */
export interface PrecoVisto { preco: number; lucro: number | null; /** O lucro em percentagem deste preço. */ margem: number | null; mercado: { diferenca: number; percentagem: number } | null; veredicto: Simulacao["veredicto"] }
export interface PrecosVistos { de: PrecoVisto | null; ate: PrecoVisto }
export interface VistaPreco { preco: string; lucro: string | null; mercado: string | null; veredicto: { tom: import("./ecra.types").Tom; mensagem: string } | null }
