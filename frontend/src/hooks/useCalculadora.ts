"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { PEDIDO_CATALOGO } from "@/hooks/useCatalogo";
import { eHoje } from "@/lib/formatar";
import { limitesDe } from "@/lib/intervalo";
import { type Erros } from "@/lib/regras";
import { montarAvaliacao } from "@/lib/vistaAvaliacao";
import { montarFaixas } from "@/lib/vistaMercado";
import { montarResumoMercado } from "@/lib/vistaRelatorio";
import { avaliar } from "@/services/avaliacao.service";
import { obterVisto } from "@/services/consulta.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { limparSimulador, mudarSimulador, reporSimulador } from "@/stores/simulador.store";
import type { EntradaAvaliacao } from "@/types/avaliacao.types";
import type { PedidoConsulta } from "@/types/consulta.types";
import type { PedidoPartilha } from "@/types/partilha.types";
import { aplicarEscolha, comecarPelo, gruposDoCarro, lerCarro, montarResumo, preencherCom, SEM_ERROS, semErrosDe, VAZIO, valoresDe, type Valores } from "./useAvaliacao";
import { useAtraso } from "./useAtraso";
import { useConfirmacao } from "./useConfirmacao";
import { useConsultaGuardada } from "./useConsultaGuardada";
import { montarVisto, useMercado } from "./useMercado";
import { useCarroEscolhido, usePasso } from "./usePasso";
import { usePendente } from "./usePendente";
import { usePesquisa } from "./usePesquisa";
import { useSimulador } from "./useSimulador";

const PASSOS = ["carro", "contas"] as const;
/** Quanto se espera, depois de parar de escrever, para guardar as contas no histórico. */
const PAUSA = 1500;

type PedidoCalculadora = Extract<PedidoConsulta, { tipo: "calculadora" }>;
/** O preço do mercado de hoje ou, ao abrir uma consulta já feita, o que se viu nesse dia. */
async function pedirPreco({ entrada, consulta }: { entrada: EntradaAvaliacao; consulta?: string }) {
  const visto = consulta && await obterVisto("calculadora", consulta);
  return visto ? { avaliacao: visto.avaliacao, mercado: visto.mercado } : { avaliacao: await avaliar(entrada), mercado: null };
}

/** Escolhe-se o carro como em Comprar e Vender, com o mesmo preço do mercado. Depois, cada valor que muda refaz logo as contas. */
export function useCalculadora() {
  const { loja, escrito, erros, setEscrito, setErros, falhar, limpar, intacto } = useFormulario<Valores, Erros<Valores>>(VAZIO, SEM_ERROS);
  const [preenchido, setPreenchido] = useState<string | null>(null);
  const [pedido, mudarPasso] = usePasso(PASSOS);
  const consulta = useQuery(PEDIDO_CATALOGO);
  const envio = useMutation({ mutationFn: pedirPreco });
  const { reset: limparResultado } = envio, data = envio.data?.avaliacao, carro = envio.variables?.entrada;
  const catalogo = consulta.data ?? [];
  const escolhido = useCarroEscolhido();
  /** As últimas contas guardadas, para não repetir o pedido. */
  const guardado = useRef("");
  const { escolhida, atual, numero, recusa, aProcurar, guardar } = useConsultaGuardada("calculadora", { pronto: !consulta.isPending, abrir: (c) => {
    limpar(); setPreenchido(null);
    setEscrito(valoresDe({ entrada: c.entrada, contas: null }, catalogo));
    if (c.contas) reporSimulador(c.contas); else limparSimulador();
    envio.mutate({ entrada: c.entrada, consulta: c.id });
  } });
  const aAbrir = pedido === "contas" && !data && (aProcurar || (escolhida !== undefined && !envio.isError));
  // O carro do endereço só conta enquanto não se mexeu em nada.
  const v = intacto(escrito) ? comecarPelo(escolhido, catalogo) : escrito;
  // O passo seguinte já não traz o carro no endereço: a partir daqui conta o que está no formulário.
  const ir: typeof mudarPasso = (p, aoMudar) => { setEscrito(v); mudarPasso(p, aoMudar); };
  const passo = pedido === "contas" && (data || aAbrir) ? "contas" as const : "carro" as const;

  const simulador = useSimulador(data?.precos?.mercado ?? null);
  const visto = envio.data?.mercado;
  const deHoje = useMercado(passo === "contas" && carro && !visto ? { marca: carro.marca, modelo: carro.modelo, ano: carro.ano, ...limitesDe(carro), combustivel: carro.combustivel } : null);
  const mercado = visto ? montarVisto(visto, carro?.modelo === null) : deHoje;

  // O Next guarda o estado das páginas de onde se sai. Ao sair, limpa tudo para começar do zero.
  useEffect(() => () => { limpar(); setPreenchido(null); limparResultado(); }, [limpar, limparResultado]);

  // Guarda as contas quando a pessoa para de mexer nos valores. Com valores por preencher, ficam as últimas que estavam certas.
  const registar = (p: PedidoCalculadora) => {
    const texto = JSON.stringify(p);
    if (texto === guardado.current) return;
    guardado.current = texto;
    guardar(p);
  };
  const aRegistar = useEffectEvent((texto: string) => { if (texto) registar(JSON.parse(texto) as PedidoCalculadora); });
  // Numa consulta já feita só se vê: experimentar outros valores não apaga o que se respondeu nesse dia.
  // A que ainda não tem contas, de hoje, continua: é a de quem criou conta para ver o resultado.
  const continua = !!escolhida && escolhida.contas === null && atual === escolhida.id && eHoje(escolhida.feitaEm);
  const contasFeitas = passo === "contas" && (!escolhida || continua) && carro && simulador.contas ? JSON.stringify({ tipo: "calculadora", entrada: { ...carro, operacao: simulador.operacao }, contas: simulador.contas } satisfies PedidoCalculadora) : "";
  const parado = useAtraso(contasFeitas, PAUSA);
  useEffect(() => { aRegistar(parado); }, [parado]);

  const { mensagem, ...pesquisa } = usePesquisa((f) => {
    const novo = preencherCom(f, catalogo);
    setEscrito(novo); setErros({}); limparResultado();
    setPreenchido(`Preenchemos: ${novo.grupo || novo.marca}${novo.ano && `, ${novo.ano}`}. Confirme e complete o que falta.`);
  });

  const { confirmar, confirmacao } = useConfirmacao(), pendente = usePendente();
  const entradaVista = carro && { ...carro, operacao: simulador.operacao };
  const vista = data && entradaVista ? montarAvaliacao(entradaVista, data) : null;
  const { limite } = simulador;
  useAcoes(loja, {
    alterar: (id: string, valor: string) => {
      setEscrito((x) => aplicarEscolha(intacto(x) ? v : x, id, valor, catalogo));
      setErros((x) => ({ ...x, ...semErrosDe(id) }));
      setPreenchido(null);
      limparResultado();
    },
    avancar: () => {
      const { carro: lido, erros: falhas } = lerCarro(v);
      if (!lido) return falhar(falhas);
      const entrada: EntradaAvaliacao = { operacao: "comprar", ...lido, preco: null, reparacao: 0 };
      const nova: PedidoCalculadora = { tipo: "calculadora", entrada, contas: null };
      confirmar([entrada], () => pendente.exigirConta(nova, () => envio.mutate({ entrada }, { onError: pendente.aoFalhar(nova), onSuccess: () => {
        // O preço escrito à mão era o do carro anterior.
        mudarSimulador({ mediana: "" });
        guardado.current = "";
        registar(nova);
        ir("contas");
      } })));
    },
  });

  return {
    loja, passo, ir, confirmacao, simulador, mercado, aAbrir, consulta: escolhida, continua, atual, numero, recusa, visto: visto !== undefined && visto !== null,
    grupos: gruposDoCarro(v, catalogo, erros),
    resumo: montarResumo(v, catalogo),
    pesquisa: { ...pesquisa, mensagem: mensagem ?? preenchido },
    /** Que carros entram no quadro do mercado. */
    notaMercado: carro && (carro.modelo === null || carro.ano === null || (carro.km === null) ? `Os veículos da sua pesquisa${carro.km === null ? "" : ", com qualquer quilometragem"}.` : "Veículos deste modelo e deste ano, com qualquer quilometragem."),
    vista: vista && data && { ...vista, resumo: montarResumoMercado(entradaVista!, data, limite && limite.valor > 0 ? { rotulo: limite.rotulo, valor: limite.valor } : null, simulador.simulacao), graficos: { ...vista.graficos, precos: limite && limite.valor > 0 ? montarFaixas(data.faixas, { nome: "o valor calculado", valor: limite.valor }) : vista.graficos.precos } },
    // Sem as contas feitas, partilha-se só o preço do mercado.
    partilha: data && carro ? { tipo: "avaliacao", ferramenta: "calculadora", consulta: envio.variables?.consulta, entrada: { ...carro, operacao: simulador.operacao }, contas: simulador.contas } satisfies PedidoPartilha : null,
    aEnviar: envio.isPending || pendente.aGuardar, guardada: pendente.janela,
    erro: pendente.erro ?? envio.error?.message ?? consulta.error?.message ?? null,
    recomecar: () => ir("carro", () => { limpar(); setPreenchido(null); limparResultado(); }),
  };
}
