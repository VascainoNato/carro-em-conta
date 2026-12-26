"use client";

import { useQuery } from "@tanstack/react-query";
import { formatarNumero, nomeGrupo, plural } from "@/lib/formatar";
import { simples } from "@/lib/texto";
import { obterCatalogo } from "@/services/avaliacao.service";
import type { MarcaCatalogo } from "@/types/avaliacao.types";

/** As versões já estão contadas na linha do modelo todo. */
const somar = (m: MarcaCatalogo) => m.modelos.filter((x) => !x.parte).reduce((s, x) => s + x.anuncios, 0);

export function montarCatalogo(catalogo: MarcaCatalogo[]) {
  if (!catalogo.length) return null;
  return {
    total: formatarNumero(catalogo.reduce((s, m) => s + somar(m), 0)),
    // As que têm mais anúncios primeiro: são as mais procuradas.
    marcas: [...catalogo].sort((a, b) => somar(b) - somar(a)).map((m) => {
      const grupos = [...new Set(m.modelos.map(nomeGrupo))].map((valor) => ({ valor, rotulo: valor.replace(/ \(.*/, "") }));
      return {
        nome: m.marca, anuncios: plural(somar(m), "anúncio", "anúncios"), quantos: plural(grupos.length, "modelo", "modelos"), modelos: grupos,
        // Com um só modelo não há nada a escolher: o formulário já o preenche.
        escolhas: grupos.length > 1 ? [{ valor: "", rotulo: "Ainda não sei" }, ...grupos] : [],
      };
    }),
  };
}

export type VistaMarca = NonNullable<ReturnType<typeof montarCatalogo>>["marcas"][number];

const MAXIMO = 8;
/** As marcas e os modelos com todas as palavras escritas. Um modelo só aparece quando se escreve parte do nome dele, e não só a marca. */
export function procurarCarro(marcas: VistaMarca[], texto: string) {
  const palavras = simples(texto).split(/\s+/).filter(Boolean);
  if (!palavras.length) return { marcas, modelos: [] };
  const modelos = marcas.flatMap((m) => {
    const marca = simples(m.nome), resto = palavras.filter((p) => !marca.includes(p));
    return resto.length ? m.modelos.filter((x) => resto.every((p) => simples(x.rotulo).includes(p))).map((x) => ({ marca: m.nome, ...x })) : [];
  });
  // Os que começam pelo que se escreveu são os mais prováveis.
  const comeca = (x: { rotulo: string }) => (palavras.some((p) => simples(x.rotulo).startsWith(p)) ? 0 : 1);
  return { marcas: marcas.filter((m) => palavras.every((p) => simples(m.nome).includes(p))), modelos: modelos.sort((a, b) => comeca(a) - comeca(b) || a.rotulo.length - b.rotulo.length).slice(0, MAXIMO) };
}

/** Os anúncios recolhem-se uma vez por dia: não é preciso voltar a pedir o catálogo em cada página. */
export const PEDIDO_CATALOGO = { queryKey: ["catalogo"], queryFn: ({ signal }: { signal: AbortSignal }) => obterCatalogo(signal), staleTime: 5 * 60_000 };

/** Na página inicial é só um complemento: se falhar, a página fica sem as marcas e não mostra a avaria. */
export function useCatalogo() {
  const { data } = useQuery({ ...PEDIDO_CATALOGO, retry: false, meta: { discreto: true } });
  return montarCatalogo(data ?? []);
}
