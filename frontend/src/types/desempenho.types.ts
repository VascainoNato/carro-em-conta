import type { EstadoNoQuadro, MotivoPerda } from "./processo.types";

/** Um lucro só se soma quando se sabe o preço final e as contas do carro. "foraDasContas" diz quantos negócios ficaram de fora. */
export interface Margem { total: number; negocios: number; foraDasContas: number }
export interface Desempenho {
  totais: {
    consultas: number; pedidas: number; aprovadas: number; /** As aprovadas com valores mudados. */ corrigidas: number; alteracoes: number; recusadas: number; feitos: number; perdidos: number;
    /** Feitos em cada 100 negócios concluídos. Null sem nenhum. */ taxa: number | null;
    compras: { numero: number; valor: number }; vendas: { numero: number; valor: number };
    /** Nas vendas, com o preço a que se vendeu. */ margemVendas: Margem;
    /** Nas compras, se vender ao preço de mercado do dia da consulta. */ margemPrevista: Margem;
    /** Metade das respostas demorou menos do que isto, em minutos. */ resposta: number | null;
  };
  /** O período de cada ponto: dia até 31 dias, semana até 92, e depois mês. */
  passo: "dia" | "semana" | "mes"; serie: { inicio: string; consultas: number; feitos: number }[];
  pessoas: { id: string; nome: string; consultas: number; feitos: number; perdidos: number; taxa: number | null; margemVendas: number }[];
  /** Onde estão hoje as consultas feitas no período. */ estados: { estado: EstadoNoQuadro; /** O nome que a loja deu à coluna. */ passo?: string; total: number }[];
  motivos: { motivo: MotivoPerda; total: number }[];
}

export interface PessoaDesempenho { id: string; nome: string; iniciais: string; dados: { rotulo: string; valor: string }[] }
export interface VistaDesempenho {
  mostradores: Record<"taxa" | "resposta", import("./ecra.types").VistaMostrador>;
  gerais: import("./ecra.types").Indicador[]; negocios: import("./ecra.types").Indicador[]; avaliacoes: import("./ecra.types").Indicador[];
  linha: import("./ecra.types").VistaLinha | null; estados: import("./ecra.types").Barra[]; motivos: import("./ecra.types").Barra[]; vendedores: import("./ecra.types").Barra[];
  /** Nenhuma pedida nem respondida no período. */ semAvaliacoes: boolean;
  pessoas: PessoaDesempenho[]; nota: string | null;
}
