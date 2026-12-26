import { create } from "zustand";
import type { Enviado } from "@/types/conta.types";

/** O que passa entre "Entrar", "Criar conta" e "Não consigo entrar". Fica só em memória: nunca vai para o endereço nem fica guardado no browser. */
interface Acesso { email: string; /** O código pedido para entrar, para não se perder ao mudar de página. */ tentativa: Enviado<string> | null; reenvio: boolean }
export const useAcessoStore = create<Acesso>()(() => ({ email: "", tentativa: null, reenvio: false }));

export const useEmailConta = () => useAcessoStore((s) => s.email);
export const guardarEmail = (email: string) => useAcessoStore.setState({ email });

export const useTentativa = () => useAcessoStore((s) => s.tentativa);
export const guardarTentativa = (tentativa: Enviado<string> | null) => useAcessoStore.setState({ tentativa, reenvio: false });

/** Quem carrega em "Pedir outro código" quer um novo assim que chegar ao ecrã dele. Só conta uma vez. */
export const querReenvio = () => useAcessoStore.setState({ reenvio: true });
export function gastarReenvio() {
  const { reenvio } = useAcessoStore.getState();
  if (reenvio) useAcessoStore.setState({ reenvio: false });
  return reenvio;
}
