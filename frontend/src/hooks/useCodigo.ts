"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { ErroHttp } from "@/lib/http";
import { regras, validar } from "@/lib/regras";
import type { Conta, Enviado, PedidoCodigo, VistaCodigo } from "@/types/conta.types";

const TAMANHO = 6;
const ESQUEMA = z.object({ codigo: regras.codigo });
/** Fica só com os algarismos: aceita um código colado com espaços ou traços. */
export const limparCodigo = (texto: string) => texto.replace(/\D/g, "").slice(0, TAMANHO);

export const mensagemDe = (e: Error | null) => (e instanceof ErroHttp ? e.campos[0]?.mensagem : undefined) ?? e?.message ?? null;

const segundos = (ate: number, agora: number) => Math.max(0, Math.ceil((ate - agora) / 1000));
const esperaDe = (e: Error) => (e instanceof ErroHttp && e.codigo === "DEMASIADOS_PEDIDOS" ? e.detalhe.tentarEmSegundos ?? 0 : 0);
interface Opcoes<D> {
  enviar: (dados: D) => Promise<PedidoCodigo>;
  confirmar: (entradaId: string, codigo: string, dados: D) => Promise<Conta>;
  aoEnviar: () => void;
  aoConfirmar: (conta: Conta, dados: D) => void;
  /** Onde guardar o código pedido, se tiver de durar mais do que a página. */
  memoria?: { enviado: Enviado<D> | null; guardar: (e: Enviado<D> | null) => void };
}

/** Pede o código por email, conta o tempo até se poder pedir outro e confirma-o. Serve para entrar e para criar conta. */
export function useCodigo<D>({ enviar, confirmar, aoEnviar, aoConfirmar, memoria }: Opcoes<D>) {
  const [codigo, setCodigo] = useState("");
  const [proprio, setProprio] = useState<Enviado<D> | null>(null);
  const enviado = memoria ? memoria.enviado : proprio;
  const setEnviado = memoria ? memoria.guardar : setProprio;
  /** Até quando a API pediu para esperar: para pedir outro código e para voltar a tentar. */
  const [espera, setEspera] = useState({ pedir: 0, tentar: 0 });
  const [agora, setAgora] = useState(0);
  const [falhas, setFalhas] = useState(0);
  const [incompleto, setIncompleto] = useState<string>();

  const envio = useMutation({
    mutationFn: async ({ dados, repetido }: { dados: D; repetido: boolean }): Promise<Enviado<D>> => ({ dados, repetido, pedido: await enviar(dados), em: Date.now() }),
    // Cada código só funciona com o pedido dele: o novo substitui sempre o anterior.
    onSuccess: (novo) => { setEnviado(novo); setAgora(novo.em); setCodigo(""); setIncompleto(undefined); entrada.reset(); },
    onError: (erro) => { const s = esperaDe(erro); if (s) { setAgora(Date.now()); setEspera((x) => ({ ...x, pedir: Date.now() + s * 1000 })); } },
  });
  const entrada = useMutation({
    mutationFn: ({ e, c }: { e: Enviado<D>; c: string }) => confirmar(e.pedido.entradaId, c, e.dados),
    onSuccess: (conta, { e }) => aoConfirmar(conta, e.dados),
    onError: (erro) => {
      setFalhas((n) => n + 1);
      // Se foi a ligação que falhou, o código continua a servir.
      if (erro instanceof ErroHttp && erro.codigo.startsWith("CODIGO_")) setCodigo("");
      const s = esperaDe(erro), ate = Date.now() + s * 1000;
      // Em pausa, também não se pedem códigos novos.
      if (s) { setAgora(Date.now()); setEspera({ pedir: ate, tentar: ate }); }
    },
  });

  // O relógio só acerta depois de a página aparecer: até lá, conta a partir do envio.
  const relogio = Math.max(agora, enviado?.em ?? 0);
  const podePedir = Math.max(enviado ? enviado.em + enviado.pedido.reenviarEmSegundos * 1000 : 0, espera.pedir);
  const faltam = segundos(podePedir, relogio), pausa = segundos(espera.tentar, relogio);
  const aContar = faltam > 0;
  useEffect(() => {
    if (!aContar) return;
    const acertar = () => setAgora(Date.now());
    const primeiro = setTimeout(acertar), cada = setInterval(acertar, 1000);
    return () => { clearTimeout(primeiro); clearInterval(cada); };
  }, [aContar]);

  const verificar = (c: string) => { if (enviado && !pausa && c.length === TAMANHO && !entrada.isPending && !entrada.isSuccess) entrada.mutate({ e: enviado, c }); };
  const vista: VistaCodigo = {
    codigo, falhas, faltam, pausa,
    erro: incompleto ?? mensagemDe(entrada.error ?? (enviado ? envio.error : null)),
    aviso: enviado?.repetido && envio.isSuccess ? "Enviámos um código novo. Use o do email mais recente." : null,
    aConfirmar: entrada.isPending || entrada.isSuccess, aReenviar: envio.isPending,
    escrever: (texto) => {
      const novo = limparCodigo(texto);
      setCodigo(novo);
      setIncompleto(undefined);
      if (entrada.isError) entrada.reset();
      if (novo !== codigo) verificar(novo);
    },
    confirmar: () => {
      const { dados, erros } = validar(ESQUEMA, { codigo });
      if (dados) return verificar(dados.codigo);
      setIncompleto(erros.codigo);
      setFalhas((n) => n + 1);
    },
    reenviar: () => { if (enviado && Date.now() >= podePedir && !envio.isPending) envio.mutate({ dados: enviado.dados, repetido: true }); },
  };
  return {
    vista,
    enviado: enviado !== null,
    aPedir: envio.isPending,
    /** O erro a mostrar no formulário que pede o código. */
    erroPedido: envio.error,
    /** O erro ao confirmar o código. */
    erroCodigo: entrada.error,
    /** Se nada mudou e o código ainda vale, volta ao ecrã dele em vez de gastar outro email. */
    pedir: (dados: D) => {
      const serve = enviado && JSON.stringify(enviado.dados) === JSON.stringify(dados) && Date.now() - enviado.em < enviado.pedido.expiraEmSegundos * 1000;
      if (serve) aoEnviar();
      else envio.mutate({ dados, repetido: false }, { onSuccess: aoEnviar });
    },
    esquecerErro: () => { if (envio.isError) envio.reset(); },
    limpar: () => { setCodigo(""); setIncompleto(undefined); if (!memoria) setEnviado(null); setFalhas(0); envio.reset(); entrada.reset(); },
  };
}
