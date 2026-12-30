"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { ErroHttp } from "@/lib/http";
import { cortar } from "@/lib/registo";
import { regras, validar } from "@/lib/regras";
import { abrirSessao, pedirCodigo, verificarConta } from "@/services/conta.service";
import { gastarReenvio, guardarEmail, guardarTentativa, useEmailConta, useTentativa } from "@/stores/acesso.store";
import type { Conta } from "@/types/conta.types";
import type { EstadoGaragem } from "@/types/entrada.types";
import { mensagemDe, useCodigo } from "./useCodigo";
import { useConta } from "./useConta";
import { usePasso } from "./usePasso";
import { trazerPendente } from "./usePendente";

const ESQUEMA = z.object({ email: regras.email });
const PASSOS = ["email", "codigo"] as const;
const SEM_CONTA = "Não há nenhuma conta com este email. Confirme-o ou crie uma conta.";
const NOME = "A sua garagem";
/** O tempo de o portão abrir e o carro sair, antes de mudar de página. */
export const SAIDA = 1900;

/** O que se escreve antes do "@", para a matrícula na parede. */
export const nomeDe = (email: string) => cortar(email.trim().split("@")[0]) || NOME;

/** Entrar: escreve-se o email, chega um código e, com ele certo, o carro sai da garagem e abre o painel. */
export function useEntrada() {
  const { conta, guardar, abrirPainel, placa } = useConta();
  const email = useEmailConta();
  const [erro, setErro] = useState<string>();
  const [falhas, setFalhas] = useState(0);
  const [aberta, setAberta] = useState<Conta | null>(null);
  const [pedido, ir] = usePasso(PASSOS);
  const tentativa = useTentativa();
  const codigo = useCodigo<string>({
    memoria: { enviado: tentativa, guardar: guardarTentativa },
    enviar: async (e) => {
      if ((await verificarConta({ email: e }))?.emailLivre) throw new ErroHttp("NAO_ENCONTRADO", SEM_CONTA);
      return pedirCodigo(e);
    },
    confirmar: async (entradaId, c) => { const nova = await abrirSessao(entradaId, c); await trazerPendente(); return nova; }, aoEnviar: () => ir("codigo"), aoConfirmar: setAberta,
  });
  const { dados, erros } = validar(ESQUEMA, { email });
  const passo = pedido === "codigo" && codigo.enviado ? "codigo" : "email";
  const garagem: EstadoGaragem = aberta ? "partiu" : passo === "codigo" ? "fechada" : dados ? "pronta" : email.trim() ? "a-escrever" : "montra";

  const partir = useRef(() => {});
  const arrumar = useRef(() => {});
  useEffect(() => {
    partir.current = () => { if (aberta) abrirPainel(aberta); };
    arrumar.current = () => { if (aberta) { guardar(aberta); guardarTentativa(null); } setErro(undefined); setFalhas(0); setAberta(null); codigo.limpar(); };
  });
  useEffect(() => {
    if (!aberta) return;
    const espera = setTimeout(() => partir.current(), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : SAIDA);
    return () => clearTimeout(espera);
  }, [aberta]);
  // Quem vem de "Não consigo entrar" para pedir outro código não tem de carregar duas vezes.
  const reenviar = useRef(() => {});
  useEffect(() => { reenviar.current = codigo.vista.reenviar; });
  useEffect(() => { if (passo === "codigo" && gastarReenvio()) reenviar.current(); }, [passo]);
  // O Next guarda o estado das páginas de onde se sai: ao voltar, começa do princípio.
  useEffect(() => () => arrumar.current(), []);

  // O código estava certo, mas o lojista tirou o acesso a esta pessoa.
  const suspenso = codigo.erroCodigo instanceof ErroHttp && codigo.erroCodigo.codigo === "ACESSO_SUSPENSO" ? codigo.erroCodigo.message : null;

  return {
    suspenso, recomecar: () => { guardarTentativa(null); guardarEmail(""); codigo.limpar(); ir("email"); },
    // Enquanto o carro sai, ainda se vê o ecrã do código.
    conta: aberta ? null : conta, placa,
    passo, email, falhas, garagem, nome: nomeDe(email),
    erro: erro ?? (passo === "codigo" ? undefined : mensagemDe(codigo.erroPedido) ?? undefined),
    aPedir: codigo.aPedir, codigo: codigo.vista,
    alterar: (valor: string) => { guardarEmail(valor); setErro(undefined); codigo.esquecerErro(); },
    /** Ao sair do campo, avisa logo se o que lá está não serve. Vazio, só avisa ao carregar no botão. */
    conferir: () => { if (email.trim()) setErro(erros.email); },
    entrar: () => {
      setErro(erros.email);
      if (dados) codigo.pedir(dados.email.toLowerCase());
      else setFalhas((n) => n + 1);
    },
  };
}
