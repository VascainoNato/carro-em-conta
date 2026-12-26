"use client";

import { useQuery } from "@tanstack/react-query";
import { formatarNumero, nomeGrupo, plural } from "@/lib/formatar";
import { obterCatalogo } from "@/services/avaliacao.service";
import type { MarcaCatalogo } from "@/types/avaliacao.types";

/** As versões já estão contadas na linha do modelo todo. */
const somar = (m: MarcaCatalogo) => m.modelos.filter((x) => !x.parte).reduce((s, x) => s + x.anuncios, 0);

export function montarCatalogo(catalogo: MarcaCatalogo[]) {
  if (!catalogo.length) return null;
  return {
    total: formatarNumero(catalogo.reduce((s, m) => s + somar(m), 0)),
    marcas: catalogo.map((m) => {
      const grupos = [...new Set(m.modelos.map(nomeGrupo))].map((valor) => ({ valor, rotulo: valor.replace(/ \(.*/, "") }));
      return {
        nome: m.marca, anuncios: plural(somar(m), "anúncio", "anúncios"), modelos: grupos.map((g) => g.rotulo).join(", "),
        // Com um só modelo não há nada a escolher: o formulário já o preenche.
        escolhas: grupos.length > 1 ? [...grupos, { valor: "", rotulo: "Ainda não sei" }] : [],
      };
    }),
  };
}

export function useCatalogo() {
  const { data } = useQuery({ queryKey: ["catalogo"], queryFn: ({ signal }) => obterCatalogo(signal) });
  return montarCatalogo(data ?? []);
}
