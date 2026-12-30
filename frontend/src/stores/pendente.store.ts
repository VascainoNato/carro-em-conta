import { create } from "zustand";

/** A consulta de quem ainda não tem sessão. O segredo que a abre é um cookie que o JavaScript não vê: aqui só fica o que o ecrã precisa de dizer. */
interface Pendente { /** Há uma guardada, à espera da conta. */ guardada: boolean; /** Já está no histórico: abre-se aqui. */ href: string | null; /** Não se conseguiu abrir. Continua guardada. */ falhou: boolean }
const NADA: Pendente = { guardada: false, href: null, falhou: false };
export const usePendenteStore = create<Pendente>()(() => NADA);
export const mudarPendente = (p: Partial<Pendente>) => usePendenteStore.setState(p);
/** Só serve uma vez. */
export function tirarPendente(): Pendente {
  const p = usePendenteStore.getState();
  usePendenteStore.setState(NADA);
  return p;
}
