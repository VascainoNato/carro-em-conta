import { createContext, use, useLayoutEffect, useRef, useState } from "react";
import { createStore, useStore, type StoreApi } from "zustand";

/** O que um campo faz, seja qual for o formulário em que está. */
export interface AcoesFormulario {
  alterar: (id: string, valor: string) => void;
  /** Ao sair de um campo de escrever. */ conferir: (id: string) => void;
  avancar: () => void;
}
/** O que a pessoa escreveu, os erros de cada campo e os envios falhados, para o ecrã levar o cursor ao primeiro campo por corrigir. */
interface EstadoFormulario<V, E> extends AcoesFormulario { escrito: V; erros: E; falhas: number }
export type LojaFormulario = Pick<StoreApi<EstadoFormulario<unknown, unknown>>, "getState" | "getInitialState" | "subscribe">;

const nada = () => {};
type Novo<T> = T | ((antes: T) => T);
const aplicar = <T,>(novo: Novo<T>, antes: T) => (typeof novo === "function" ? (novo as (a: T) => T)(antes) : novo);

/** Cada página tem a sua store: o Next mantém escondidas as anteriores, e uma só para todas misturava o que se escreve em Comprar e em Vender. */
export function criarFormulario<V, E>(escrito: V, erros: E) {
  return createStore<EstadoFormulario<V, E>>()(() => ({ escrito, erros, falhas: 0, alterar: nada, conferir: nada, avancar: nada }));
}

/** O estado de um formulário. As ações escrevem-se no hook de cada um e ligam-se com "useAcoes". */
export function useFormulario<V, E>(vazio: V, semErros: E) {
  const [loja] = useState(() => criarFormulario(vazio, semErros));
  const escrito = useStore(loja, (s) => s.escrito);
  const [acoes] = useState(() => ({
    /** Ainda ninguém mexeu. Compara com o início desta store, e não com a constante de quem a usa: essa muda quando o código se atualiza com a página aberta. */
    intacto: (x: V) => x === loja.getInitialState().escrito,
    setEscrito: (novo: Novo<V>) => loja.setState((s) => ({ escrito: aplicar(novo, s.escrito) })),
    setErros: (novo: Novo<E>) => loja.setState((s) => ({ erros: aplicar(novo, s.erros) })),
    falhar: (erros: E) => loja.setState((s) => ({ erros, falhas: s.falhas + 1 })),
    limpar: () => loja.setState({ escrito: vazio, erros: semErros, falhas: 0 }),
  }));
  return { loja, escrito, erros: useStore(loja, (s) => s.erros), ...acoes };
}

/** Liga as ações do hook à store. As funções da store são sempre as mesmas e chamam a versão mais recente das do hook. */
export function useAcoes<V, E>(loja: StoreApi<EstadoFormulario<V, E>>, acoes: Partial<AcoesFormulario>) {
  const atuais = useRef(acoes);
  useLayoutEffect(() => { atuais.current = acoes; });
  useLayoutEffect(() => {
    loja.setState({ alterar: (id, valor) => atuais.current.alterar?.(id, valor), conferir: (id) => atuais.current.conferir?.(id), avancar: () => atuais.current.avancar?.() });
  }, [loja]);
}

const Contexto = createContext<LojaFormulario | null>(null);
/** Diz aos campos que estão dentro dele a que formulário pertencem. */
export const FormularioAtual = Contexto.Provider;

/** Lê a store do formulário em que o componente está. */
export function useFormularioAtual<T>(escolher: (s: EstadoFormulario<unknown, unknown>) => T): T {
  const loja = use(Contexto);
  if (!loja) throw new Error("Este componente tem de estar dentro de um FormularioAtual.");
  return useStore(loja as StoreApi<EstadoFormulario<unknown, unknown>>, escolher);
}
