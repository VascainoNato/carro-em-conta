"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { z } from "zod";
import { ErroHttp } from "@/lib/http";
import { regras, validar, type Erros } from "@/lib/regras";
import { guardarLembretes } from "@/services/garagem.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { abrirJanelaGaragem, useGaragemStore } from "@/stores/garagem.store";
import type { CampoEscolha, CampoTexto, Opcao } from "@/types/ecra.types";
import type { EscalaoIuc, PedidoLembretes, TipoLembrete } from "@/types/lembrete.types";
import { mensagemDe } from "./useCodigo";
import { abrirCarro, chaveViatura, useDadosViatura } from "./useGaragem";
import { useConta } from "./useConta";

interface Escrito { iuc: string; matricula: string; inspecao: string; seguro: string }
const VAZIO: Escrito = { iuc: "", matricula: "", inspecao: "", seguro: "" }, SEM_ERROS: Erros<Escrito> = {};
const ESCALOES: Opcao[] = [{ valor: "", rotulo: "Sem lembrete" }, { valor: "ate-100", rotulo: "Até 100 €" }, { valor: "ate-500", rotulo: "Mais de 100 € e até 500 €" }, { valor: "mais-500", rotulo: "Mais de 500 €" }, { valor: "nao-sei", rotulo: "Não sei" }];
/** Os nomes dos campos na API e aqui. */
const DA_API: Record<string, keyof Escrito> = { "inspecao.matricula": "matricula", "inspecao.data": "inspecao" };

/** O dia de hoje no relógio de quem visita: AAAA-MM-DD. */
const hoje = () => new Intl.DateTimeFormat("sv-SE").format(new Date());
const futura = regras.dataOpcional.refine((d) => !d || d >= hoje(), "Indique uma data a partir de hoje.");
const REGRAS = z.object({ iuc: z.string().transform((t) => (t || null) as EscalaoIuc | null), matricula: regras.dataOpcional.refine((d) => !d || d <= hoje(), "Indique uma data até hoje."), inspecao: futura, seguro: futura });

/** Um campo vazio é um lembrete que não se quer. */
export function lerLembretes(v: Escrito): { pedido?: PedidoLembretes; erros: Erros<Escrito> } {
  const { dados: d, erros } = validar(REGRAS, v);
  return d ? { erros, pedido: { iuc: d.iuc, inspecao: d.matricula || d.inspecao ? { matricula: d.matricula, data: d.inspecao } : null, seguro: d.seguro } } : { erros };
}
export const escreverLembretes = ({ iuc, inspecao, seguro }: PedidoLembretes): Escrito => ({ iuc: iuc ?? "", matricula: inspecao?.matricula ?? "", inspecao: inspecao?.data ?? "", seguro: seguro ?? "" });

export function useLembretes() {
  const cliente = useQueryClient(), { conta } = useConta(), janela = useGaragemStore((s) => s.janela), id = janela?.tipo === "lembretes" ? janela.id : null, { data, error: falhou } = useDadosViatura(id);
  const { loja, escrito: v, erros, setEscrito, setErros, falhar, limpar } = useFormulario(VAZIO, SEM_ERROS), pronto = !!data;
  const fechar = () => { abrirJanelaGaragem(null); if (id) abrirCarro(id); };
  // Volta ao carro, onde estão as datas que a API calculou.
  const { mutate, isPending, error, reset } = useMutation({ mutationFn: guardarLembretes, meta: { discreto: true }, onSuccess: (carro) => { cliente.setQueryData(chaveViatura(conta?.id, carro.id), carro); fechar(); } });
  const comecar = useEffectEvent(() => { limpar(); reset(); setEscrito(escreverLembretes(data!.lembretes)); });
  useEffect(() => { if (id && pronto) comecar(); }, [id, pronto]);
  function submeter() {
    if (isPending || !id || !pronto) return;
    const { pedido, erros: e } = lerLembretes(v);
    if (pedido) mutate({ id, ...pedido }); else falhar(e);
  }
  useAcoes(loja, { avancar: submeter, alterar: (campo, valor) => { if (error) reset(); setErros((e) => ({ ...e, [campo]: undefined })); setEscrito((x) => ({ ...x, [campo]: valor })); } });
  const daApi: Erros<Escrito> = error instanceof ErroHttp ? Object.fromEntries(error.campos.map((c) => [DA_API[c.campo] ?? c.campo, c.mensagem])) : {}, todos = { ...erros, ...daApi };
  const dia = (campo: "matricula" | "inspecao" | "seguro", rotulo: string, ajuda: string): CampoTexto => ({ id: campo, rotulo, ajuda, tipo: "date", valor: v[campo], erro: todos[campo], autoComplete: "off" });
  const porTipo: Record<TipoLembrete, (CampoEscolha | CampoTexto)[]> = {
    iuc: [{ id: "iuc", rotulo: "IUC de todos os seus veículos", valor: v.iuc, opcoes: ESCALOES, erro: todos.iuc }],
    seguro: [dia("seguro", "Renovação do seguro (opcional)", "A data que está na apólice.")],
    inspecao: [dia("matricula", "Data da matrícula (opcional)", "Para calcular a inspeção de um ligeiro de passageiros. Só a data, não o número."), dia("inspecao", "Próxima inspeção (opcional)", "Se souber a data certa, ou se for outro tipo de veículo.")],
  };
  return { aberta: id !== null, pronto, loja, campos: (["iuc", "seguro", "inspecao"] as const).flatMap((t) => (data?.lembretes.tipos.includes(t) ? porTipo[t] : [])), submeter, aEnviar: isPending, erro: falhou && !data ? falhou.message : Object.keys(daApi).length ? null : mensagemDe(error), fechar };
}
