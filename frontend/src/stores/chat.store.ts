import { create } from "zustand";
import type { Envio, FicheiroEscolhido } from "@/types/chat.types";

interface EstadoChat {
  dono: string | null; ligada: boolean; envios: Envio[];
  /** O que se escreveu e ainda não se enviou, por conversa. */
  rascunhos: Record<string, string>; anexos: Record<string, FicheiroEscolhido | null>;
  /** Quem está a escrever, por conversa. */
  aEscrever: Record<string, string>;
  /** Quantas conversas se pedem à API. As que têm mensagens por ler vêm sempre. */ quantas: number;
}
export const CONVERSAS = 30, CONVERSAS_MAXIMO = 1000;
const VAZIO: EstadoChat = { dono: null, ligada: false, envios: [], rascunhos: {}, anexos: {}, aEscrever: {}, quantas: CONVERSAS };
export const useChatStore = create<EstadoChat>()(() => VAZIO);

/** Quem entra a seguir no mesmo navegador não vê nada de quem saiu. */
export const abrirChat = (dono: string) => useChatStore.setState((s) => (s.dono === dono ? s : { ...VAZIO, dono }));
export const limparChat = () => useChatStore.setState(VAZIO);
export const verConversas = (quantas: number) => useChatStore.setState((s) => ({ quantas: Math.min(CONVERSAS_MAXIMO, Math.max(s.quantas, quantas)) }));
export const mudarLigada = (ligada: boolean) => useChatStore.setState({ ligada });
export const guardarRascunho = (conversa: string, texto: string) => useChatStore.setState((s) => ({ rascunhos: { ...s.rascunhos, [conversa]: texto } }));
export const guardarAnexo = (conversa: string, anexo: FicheiroEscolhido | null) => useChatStore.setState((s) => ({ anexos: { ...s.anexos, [conversa]: anexo } }));
export const guardarEnvio = (e: Envio) => useChatStore.setState((s) => ({ envios: s.envios.some((x) => x.chave === e.chave) ? s.envios.map((x) => (x.chave === e.chave ? e : x)) : [...s.envios, e] }));
export const tirarEnvio = (chave: string) => useChatStore.setState((s) => ({ envios: s.envios.filter((e) => e.chave !== chave) }));

const relogios = new Map<string, ReturnType<typeof setTimeout>>();
/** O aviso chega de 3 em 3 segundos enquanto se escreve. Sem outro, desaparece. */
export function mostrarQueEscreve(conversa: string, pessoa: string) {
  clearTimeout(relogios.get(conversa));
  useChatStore.setState((s) => ({ aEscrever: { ...s.aEscrever, [conversa]: pessoa } }));
  relogios.set(conversa, setTimeout(() => pararDeEscrever(conversa), 5000));
}
export const pararDeEscrever = (conversa: string) => useChatStore.setState((s) => ({ aEscrever: Object.fromEntries(Object.entries(s.aEscrever).filter(([c]) => c !== conversa)) }));
