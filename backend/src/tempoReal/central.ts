import type { Avisos, Evento } from '../types/chat.types.ts';

/** O mínimo de uma ligação, para os testes usarem uma falsa. */
export interface Ligacao { enviar(texto: string): void; fechar(): void }
interface Aberta { conta: string; /** Null num particular. */ loja: string | null; sessao: string; ligacao: Ligacao }
export type Central = ReturnType<typeof criarCentral>;

/** Quem está ligado neste servidor. Com vários servidores, estes avisos terão de passar de uns para os outros. */
export function criarCentral() {
  const abertas = new Map<string, Set<Aberta>>();
  const de = (conta: string) => abertas.get(conta) ?? new Set<Aberta>();
  const ligadas = (contas: string[]) => contas.filter(c => abertas.has(c));
  /** Só dentro da mesma loja: um particular não sabe de mais ninguém, nem ninguém dele. */
  function presenca(loja: string | null) {
    if (!loja) return;
    const daLoja = [...abertas.values()].flatMap(s => [...s]).filter(a => a.loja === loja), texto = JSON.stringify({ tipo: 'presenca', ligadas: [...new Set(daLoja.map(a => a.conta))] } satisfies Evento);
    for (const a of daLoja) a.ligacao.enviar(texto);
  }
  const avisos: Avisos = {
    ligadas,
    enviar: (contas, e) => { const texto = JSON.stringify(e); for (const c of contas) for (const a of de(c)) a.ligacao.enviar(texto); },
    fecharConta: conta => { for (const a of [...de(conta)]) a.ligacao.fechar(); },
    fecharSessao: sessao => { for (const s of [...abertas.values()]) for (const a of [...s]) if (a.sessao === sessao) a.ligacao.fechar(); },
  };
  return {
    avisos,
    quantas: (conta: string) => de(conta).size,
    /** Devolve o que tira a ligação da lista. */
    juntar(a: Aberta) {
      abertas.set(a.conta, de(a.conta).add(a));
      presenca(a.loja);
      return () => {
        const s = de(a.conta);
        if (!s.delete(a)) return;
        if (!s.size) abertas.delete(a.conta);
        presenca(a.loja);
      };
    },
  };
}
