"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { formatarData } from "@/lib/formatar";
import { semContas, textoPartilha } from "@/lib/vistaPartilha";
import { criarPartilha, criarPdf } from "@/services/partilha.service";
import type { Opcao } from "@/types/ecra.types";
import type { ModoPartilha, PedidoPartilha } from "@/types/partilha.types";

export const MODOS: Opcao<ModoPartilha>[] = [{ valor: "tudo", rotulo: "Tudo" }, { valor: "mercado", rotulo: "Só o preço do mercado" }];

/** Entrega o ficheiro ao navegador, que o guarda na pasta das transferências. */
function descarregar({ nome, ficheiro }: { nome: string; ficheiro: Blob }) {
  const url = URL.createObjectURL(ficheiro), a = document.createElement("a");
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function usePdf(corpo: { pedido: PedidoPartilha } | { codigo: string }) {
  const { mutate, isPending, error, reset } = useMutation({ mutationFn: criarPdf, onSuccess: descarregar, meta: { discreto: true } });
  useEffect(() => () => reset(), [reset]);
  return { descarregar: () => mutate(corpo), aPreparar: isPending, erro: error?.message ?? null };
}

/** O link só se cria quando a janela abre. O mesmo resultado, aberto outra vez, usa o mesmo link. */
export function usePartilha(completo: PedidoPartilha) {
  const [aberta, setAberta] = useState(false);
  const [modo, setModo] = useState<ModoPartilha>("tudo");
  const [copiado, setCopiado] = useState<string | null>(null);
  // O Next guarda o estado das páginas de onde se sai.
  useEffect(() => () => { setAberta(false); setModo("tudo"); setCopiado(null); }, []);
  const pedido = modo === "mercado" ? semContas(completo) : completo;
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["partilha", pedido], queryFn: ({ signal }) => criarPartilha(pedido, signal),
    enabled: aberta, retry: false, staleTime: Infinity, gcTime: Infinity, meta: { discreto: true },
  });
  const url = aberta && data ? `${window.location.origin}/partilha/${data.codigo}` : null;
  const texto = textoPartilha(pedido), mensagem = encodeURIComponent(`${texto}\n${url}`);
  return {
    aberta, abrir: () => setAberta(true), fechar: () => { setAberta(false); setCopiado(null); },
    pedido, modo, mudarModo: (m: ModoPartilha) => { setModo(m); setCopiado(null); },
    temContas: completo.tipo === "avaliacao" && completo.contas !== null,
    estado: url ? "pronto" as const : error && !isFetching ? "erro" as const : "a-preparar" as const,
    erro: error?.message ?? null, tentar: () => { void refetch(); },
    link: url && data ? {
      url, validade: `O link funciona até ${formatarData(data.expiraEm.slice(0, 10))}.`,
      whatsapp: `https://wa.me/?text=${mensagem}`,
      email: `mailto:?subject=${encodeURIComponent(`${texto} | QuantoCusta`)}&body=${mensagem}`,
      copiado: copiado === url,
      copiar: () => navigator.clipboard?.writeText(url).then(() => setCopiado(url), () => {}),
      // Só existe em telemóveis e em alguns navegadores. Fechar esse menu não é um erro.
      outras: "share" in navigator ? () => { navigator.share({ title: "QuantoCusta", text: texto, url }).catch(() => {}); } : null,
    } : null,
  };
}
