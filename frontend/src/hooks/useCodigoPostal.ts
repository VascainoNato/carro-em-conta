"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { camposDaMorada, SEM_MORADA, type CamposMorada } from "@/lib/registo";
import { regras } from "@/lib/regras";
import { procurarCodigoPostal } from "@/services/conta.service";

interface Procura { codigo: string; ruas: string[]; aviso?: string }

/** Procura a morada quando o código postal fica completo. "preencher" recebe o código procurado, a morada e a que tinha sido preenchida antes. */
export function useCodigoPostal(preencher: (codigo: string, nova: CamposMorada, anterior: CamposMorada) => void) {
  const cliente = useQueryClient();
  const [procura, setProcura] = useState<Procura>({ codigo: "", ruas: [] });
  const pedido = useRef("");
  const anterior = useRef(SEM_MORADA);
  // O Next guarda o estado das páginas de onde se sai: na visita seguinte, o mesmo código tem de voltar a procurar.
  useEffect(() => () => { pedido.current = ""; anterior.current = SEM_MORADA; }, []);

  async function procurar(codigo: string) {
    if (codigo === pedido.current) return;
    pedido.current = codigo;
    if (!regras.codigoPostal.safeParse(codigo).success) return;
    setProcura({ codigo, ruas: [], aviso: "A procurar a morada…" });
    const r = await cliente.fetchQuery({ queryKey: ["codigo-postal", codigo], queryFn: () => procurarCodigoPostal(codigo), staleTime: Infinity, retry: false })
      .then((m) => ({ nova: camposDaMorada(m), ruas: m.ruas, aviso: undefined }), (e: Error) => ({ nova: SEM_MORADA, ruas: [], aviso: e.message }));
    // Entretanto a pessoa pode ter escrito outro código.
    if (pedido.current !== codigo) return;
    // Sem resultado, limpa o que veio do código anterior: já não é desta morada.
    preencher(codigo, r.nova, anterior.current);
    anterior.current = r.nova;
    setProcura({ codigo, ruas: r.ruas, aviso: r.aviso });
  }
  return { procura, procurar };
}
