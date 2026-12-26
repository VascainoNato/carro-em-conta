"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import type { Sentido } from "@/lib/sentido";
import { viajar } from "@/lib/viagem";
import { cortar } from "@/lib/registo";
import { fecharSessao, obterConta } from "@/services/conta.service";
import { limparPesquisa } from "@/stores/cabecalho.store";
import type { Conta } from "@/types/conta.types";
import { guardarEmail, guardarSemAntiga } from "@/stores/acesso.store";
import { limparChat } from "@/stores/chat.store";
import { partir } from "@/stores/partida.store";

const CHAVE = ["conta"];
/** O que é de quem sai e não pode ficar à vista de quem entrar a seguir. */
const DA_CONTA = ["consultas", "consulta", "links", "partilha", "loja", "chat"];
export const PEDIDO_CONTA = { queryKey: CHAVE, queryFn: ({ signal }: { signal: AbortSignal }) => obterConta(signal), retry: false, staleTime: 5 * 60_000, meta: { discreto: true } };
export const PAINEL = "/painel";
/** Para onde se volta ao sair de uma consulta: com sessão, nunca se sai do painel. */
export const useInicio = () => (useConta().conta ? PAINEL : "/");
/** O nome do stand ou o primeiro nome, à medida de uma matrícula. */
const placaDe = (c: Conta) => cortar(c.loja?.nome ?? c.stand?.nome ?? c.nome.split(" ")[0]);
const semAvisos = () => () => {};

const TIPOS: Record<Conta["tipo"], string> = { particular: "Particular", lojista: "Profissional", vendedor: "Vendedor" };

export const montarLinhasConta = (c: Conta) => [
  { rotulo: "Nome", valor: c.nome },
  { rotulo: "Email", valor: c.email },
  { rotulo: "Conta", valor: TIPOS[c.tipo] },
  ...(c.tipo === "vendedor" && c.loja ? [{ rotulo: "Loja", valor: c.loja.nome }] : []),
  ...(c.stand ? [{ rotulo: "Stand", valor: c.stand.nome }, { rotulo: "NIF", valor: c.stand.nif.replace(/(\d{3})(?=\d)/g, "$1 ") }] : []),
  { rotulo: "Morada", valor: `${c.morada.rua}, ${c.morada.codigoPostal} ${c.morada.localidade}` },
  { rotulo: "Concelho", valor: `${c.morada.concelho.nome} (${c.morada.concelho.distrito})` },
];

/** A conta de quem tem sessão aberta. A sessão é um cookie que o JavaScript não vê: só a API sabe se existe. */
export function useConta() {
  const cliente = useQueryClient();
  const router = useRouter();
  const { data, isPending, error, refetch } = useQuery(PEDIDO_CONTA);
  const guardar = (conta: Conta | null) => {
    // Um pedido antigo ainda a caminho não pode desfazer o que se acabou de saber.
    void cliente.cancelQueries({ queryKey: CHAVE });
    cliente.setQueryData(CHAVE, conta);
  };
  /** Muda de página com a animação do carro, a partir do código e não de um clique. */
  const seguir = (destino: string, sentido: Sentido, aoMudar: () => void) => viajar(sentido, destino, () => { aoMudar(); router.push(destino); });
  // Quem sai da conta volta ao início.
  const saida = useMutation({ mutationFn: fecharSessao, onSuccess: () => seguir("/", "tras", () => { guardarEmail(""); guardarSemAntiga(false); guardar(null); for (const chave of DA_CONTA) cliente.removeQueries({ queryKey: [chave] }); limparPesquisa(); limparChat(); }) });
  /** Com a sessão aberta, o carro parte e o ecrã abre no painel, ou noutra página da conta. */
  const abrirPainel = (nova: Conta, aviso: string | null = null, destino = PAINEL) => partir(placaDe(nova), aviso, () => { guardar(nova); router.push(destino); });
  // O HTML vem do servidor sem conta. Se a API responder antes de a página estar pronta, espera: o primeiro desenho tem de ser igual.
  const pronta = useSyncExternalStore(semAvisos, () => true, () => false);
  const conta = (pronta && data) || null;
  return {
    conta, guardar, abrirPainel,
    aCarregar: !pronta || isPending, erro: error, repetir: () => { void refetch(); },
    placa: conta && placaDe(conta),
    linhas: conta ? montarLinhasConta(conta) : [],
    sair: () => saida.mutate(), aSair: saida.isPending, erroSair: saida.error?.message ?? null,
  };
}
