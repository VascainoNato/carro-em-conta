"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { COLUNAS_MAXIMO, comecarEdicao, DA_AVALIACAO, fixa, juntarColuna, lerEdicao, moverColuna, porArrumar, reporColuna, tirarColuna } from "@/lib/colunas";
import { ErroHttp } from "@/lib/http";
import { gravarQuadro } from "@/services/processo.service";
import { abrirEdicao, editar, fecharEdicao, mostrarErros, pegarColuna, useColunasStore } from "@/stores/colunas.store";
import { avisarQuadro } from "@/stores/quadro.store";
import type { QuadroLoja } from "@/types/processo.types";
import { mensagemDe } from "./useCodigo";
import { chaveColunas, useColunas } from "./useColunas";
import { useConta } from "./useConta";
import { acertarProcessos } from "./useProcesso";

/** Mudar as colunas do quadro: nomes, ordem, novas e as que saem. */
export function useEditarColunas() {
  const cliente = useQueryClient(), contaId = useConta().conta?.id, { quadro } = useColunas(), { edicao, erros, aArrastar } = useColunasStore();
  useEffect(() => fecharEdicao, []);
  const envio = useMutation({
    mutationFn: gravarQuadro, meta: { discreto: true },
    onSuccess: (q) => { cliente.setQueryData<QuadroLoja>(chaveColunas(contaId), q); fecharEdicao(); avisarQuadro("Colunas guardadas. A equipa já as vê assim."); },
    // Entraram consultas numa coluna que estava vazia: passa a pedir-se o destino.
    onError: (e) => { const sai = e instanceof ErroHttp && e.campos[0]?.campo.startsWith("destinos.") ? e.campos[0].campo.slice(9) : null; if (sai) editar((v) => ({ ...v, fora: v.fora.map((l) => (l.id === sai ? { ...l, total: Math.max(1, l.total) } : l)) })); },
    onSettled: () => acertarProcessos(cliente, contaId),
  });
  const abrir = () => { if (quadro) { envio.reset(); avisarQuadro(null); abrirEdicao(comecarEdicao(quadro)); } };
  function guardar() {
    if (!edicao || envio.isPending) return;
    const { pedido, erros: novos } = lerEdicao(edicao);
    if (!pedido) return mostrarErros(novos);
    envio.mutate(pedido);
  }
  const mudou = envio.error instanceof ErroHttp && envio.error.codigo === "QUADRO_MUDOU", linhas = edicao?.linhas ?? [], fora = edicao?.fora ?? [], deFora = (id: string) => fora.find((l) => l.origem === id);
  return {
    pronto: quadro !== null, aberta: edicao !== null, abrir, fechar: fecharEdicao, guardar, aGuardar: envio.isPending, erro: mensagemDe(envio.error), /** Outra pessoa mudou as colunas: recomeça com as de agora. */ recomecar: mudou ? abrir : null,
    linhas: linhas.map((l, i) => {
      const junta = l.origem !== null && DA_AVALIACAO.includes(l.origem), move = !fixa(l);
      return {
        ...l, rotulo: `Nome da coluna ${i + 1}`, erro: erros[l.chave], aArrastar: aArrastar === l.chave,
        nota: l.origem === "consultas" ? "Fica sempre em primeiro." : l.origem === "concluidas" ? "Fica sempre no fim." : junta && !linhas.slice(0, i).some((x) => x.origem !== null && DA_AVALIACAO.includes(x.origem)) ? "Avaliação do gerente: esta coluna e as outras duas só saem juntas." : null,
        mudarNome: (nome: string) => editar((e) => ({ ...e, linhas: e.linhas.map((x) => (x.chave === l.chave ? { ...x, nome } : x)) })),
        subir: move && i > 1 ? () => editar((e) => moverColuna(e, l.chave, i - 1)) : null, descer: move && i < linhas.length - 2 ? () => editar((e) => moverColuna(e, l.chave, i + 1)) : null,
        tirar: move ? () => editar((e) => tirarColuna(e, l.chave)) : null, move,
        pegar: () => pegarColuna(l.chave), largar: () => pegarColuna(null), passar: () => { if (aArrastar) editar((e) => moverColuna(e, aArrastar, i)); },
      };
    }),
    juntar: linhas.length < COLUNAS_MAXIMO ? () => editar((e) => juntarColuna(e, crypto.randomUUID())) : null, maximo: COLUNAS_MAXIMO,
    /** As de origem que se podem voltar a usar. */
    repor: [["avaliacao", "Avaliação do gerente (3 colunas)", 3], ["proposta", "Proposta ao cliente", 1]].flatMap(([id, nome, quantas]) => { const l = deFora(id as string); return l && linhas.length + Number(quantas) <= COLUNAS_MAXIMO ? [{ id: id as string, nome: nome as string, fazer: () => editar((e) => reporColuna(e, l.chave)) }] : []; }),
    porArrumar: edicao ? porArrumar(edicao).map((c) => ({ ...c, valor: edicao.destinos[c.id] ?? "", erro: erros[c.id], escolher: (para: string) => editar((e) => ({ ...e, destinos: { ...e.destinos, [c.id]: para } })) })) : [],
  };
}
