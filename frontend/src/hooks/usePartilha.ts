"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { descarregar } from "@/lib/descarregar";
import { formatarData } from "@/lib/formatar";
import { semContas, textoPartilha } from "@/lib/vistaPartilha";
import { marcarPartilhada } from "@/services/consulta.service";
import { criarPartilha, criarPdf } from "@/services/partilha.service";
import type { Opcao } from "@/types/ecra.types";
import type { CorpoPdf, DestinoPartilha, ModoPartilha, PedidoPartilha } from "@/types/partilha.types";

export const MODOS: Opcao<ModoPartilha>[] = [{ valor: "tudo", rotulo: "Tudo" }, { valor: "mercado", rotulo: "Só o preço de mercado" }];

export function usePdf(corpo: CorpoPdf) {
  const { mutate, isPending, error, reset } = useMutation({ mutationFn: criarPdf, onSuccess: descarregar, meta: { discreto: true } });
  useEffect(() => () => reset(), [reset]);
  return { descarregar: () => mutate(corpo), aPreparar: isPending, erro: error?.message ?? null };
}

type ComQuem = "loja" | "stands" | null;
export const destinosDe = (comQuem: ComQuem): Opcao<DestinoPartilha>[] => [{ valor: "pessoas", rotulo: comQuem === "stands" ? "Stand com quem fala" : "Pessoas da loja" }, { valor: "link", rotulo: "Link público" }];
/** Para fora, o lucro só segue se a pessoa o escolher. */
const HABITUAL: Record<DestinoPartilha, ModoPartilha> = { pessoas: "tudo", link: "mercado" }, PARA_STANDS: typeof HABITUAL = { pessoas: "mercado", link: "mercado" };

/** O link só se cria quando se escolhe partilhar por link: qualquer pessoa que o tenha abre o resultado. O mesmo resultado, aberto outra vez, usa o mesmo link. */
export function usePartilha(completo: PedidoPartilha, consulta: string | null = null, /** Quem é de uma loja pode enviar só a alguns colegas, e um particular aos stands com quem fala. */ comQuem: ComQuem = null) {
  const cliente = useQueryClient();
  const [aberta, setAberta] = useState(false);
  const [escolhido, setDestino] = useState<DestinoPartilha | null>(null), destino = comQuem ? escolhido ?? (comQuem === "loja" ? "pessoas" : "link") : "link";
  const [mudados, setModos] = useState<Partial<typeof HABITUAL>>({}), modo = mudados[destino] ?? (comQuem === "stands" ? PARA_STANDS : HABITUAL)[destino];
  const [copiado, setCopiado] = useState<string | null>(null);
  // O Next guarda o estado das páginas de onde se sai.
  useEffect(() => () => { setAberta(false); setDestino(null); setModos({}); setCopiado(null); }, []);
  const pedido = modo === "mercado" ? semContas(completo) : completo;
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["partilha", pedido], queryFn: ({ signal }) => criarPartilha(pedido, signal),
    enabled: aberta && destino === "link", retry: false, staleTime: Infinity, gcTime: Infinity, meta: { discreto: true },
  });
  const url = aberta && destino === "link" && data ? `${window.location.origin}/partilha/${data.codigo}` : null;
  const comLink = url !== null;
  useEffect(() => {
    if (!comLink || !consulta) return;
    // Se falhar, o link funciona na mesma: só o painel não o conta.
    marcarPartilhada(consulta).then(() => cliente.invalidateQueries({ queryKey: ["consultas"] }), () => {});
  }, [comLink, consulta, cliente]);
  const texto = textoPartilha(pedido), mensagem = encodeURIComponent(`${texto}\n${url}`);
  return {
    aberta, abrir: () => setAberta(true), fechar: () => { setAberta(false); setDestino(null); setModos({}); setCopiado(null); },
    pedido, modo, mudarModo: (m: ModoPartilha) => { setModos((x) => ({ ...x, [destino]: m })); setCopiado(null); },
    destino, mudarDestino: comQuem ? (d: DestinoPartilha) => { setDestino(d); setCopiado(null); } : null,
    temContas: completo.tipo === "avaliacao" && completo.contas !== null,
    estado: url ? "pronto" as const : error && !isFetching ? "erro" as const : "a-preparar" as const,
    erro: error?.message ?? null, tentar: () => { void refetch(); },
    link: url && data ? {
      url, validade: `O link funciona até ${formatarData(data.expiraEm.slice(0, 10))}.`,
      whatsapp: `https://wa.me/?text=${mensagem}`,
      email: `mailto:?subject=${encodeURIComponent(`${texto} | TabelAuto`)}&body=${mensagem}`,
      copiado: copiado === url,
      copiar: () => navigator.clipboard?.writeText(url).then(() => setCopiado(url), () => {}),
      // Só existe em telemóveis e em alguns navegadores. Fechar esse menu não é um erro.
      outras: "share" in navigator ? () => { navigator.share({ title: "TabelAuto", text: texto, url }).catch(() => {}); } : null,
    } : null,
  };
}
