"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { ErroHttp } from "@/lib/http";
import { cortar } from "@/lib/registo";
import { regras, validar } from "@/lib/regras";
import { abrirSessao, entrarComSenha, pedirCodigo, verificarConta } from "@/services/conta.service";
import { esqueceuSenha, gastarReenvio, guardarEmail, guardarEsqueceu, guardarSemAntiga, guardarTentativa, useEmailConta, useTentativa } from "@/stores/acesso.store";
import type { Conta } from "@/types/conta.types";
import type { EstadoGaragem } from "@/types/entrada.types";
import { mensagemDe, useCodigo } from "./useCodigo";
import { PAINEL, useConta } from "./useConta";
import { usePasso } from "./usePasso";

const ESQUEMA = z.object({ email: regras.email });
const PASSOS = ["email", "codigo"] as const;
const SEM_CONTA = "Não há nenhuma conta com este email. Confirme-o ou crie uma conta.";
const SENHA_POR_CRIAR = "Já pode criar uma palavra-passe, em Editar conta, para não precisar do código.";
const NOME = "A sua garagem";
/** O tempo de o portão abrir e o carro sair, antes de mudar de página. */
export const SAIDA = 1900;

/** O que se escreve antes do "@", para a matrícula na parede. */
export const nomeDe = (email: string) => cortar(email.trim().split("@")[0]) || NOME;

/** Entrar com o email e a palavra-passe, ou com um código que chega por email. Com um deles certo, o carro sai da garagem e abre o painel. */
export function useEntrada() {
  const { conta, guardar, abrirPainel, placa } = useConta();
  const email = useEmailConta();
  const [erro, setErro] = useState<string>();
  // A palavra-passe fica só aqui e desaparece ao sair da página.
  const [senha, setSenha] = useState(""), [erroSenha, setErroSenha] = useState<string>();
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
    confirmar: (entradaId, c) => abrirSessao(entradaId, c), aoEnviar: () => ir("codigo"), aoConfirmar: (c) => { guardarSemAntiga(true); setPorCodigo(true); setAberta(c); },
  });
  const [porCodigo, setPorCodigo] = useState(false);
  const chave = useMutation({ mutationFn: entrarComSenha, meta: { discreto: true }, onSuccess: (c) => { guardarSemAntiga(false); setAberta(c); }, onError: () => setFalhas((n) => n + 1) });
  const { dados, erros } = validar(ESQUEMA, { email });
  const passo = pedido === "codigo" && codigo.enviado ? "codigo" : "email";
  const garagem: EstadoGaragem = aberta ? "partiu" : passo === "codigo" ? "fechada" : dados ? "pronta" : email.trim() ? "a-escrever" : "montra";

  const partir = useRef(() => {});
  const arrumar = useRef(() => {});
  useEffect(() => {
    partir.current = () => { if (!aberta) return;
      const outra = porCodigo && esqueceuSenha();
      guardarEsqueceu(false);
      abrirPainel(aberta, porCodigo && !outra && !aberta.temSenha ? SENHA_POR_CRIAR : null, outra ? `${PAINEL}/conta/senha` : PAINEL);
    };
    arrumar.current = () => { if (aberta) { guardar(aberta); guardarTentativa(null); } setErro(undefined); setFalhas(0); setAberta(null); setPorCodigo(false); setSenha(""); setErroSenha(undefined); chave.reset(); codigo.limpar(); };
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

  // A pessoa provou quem é, mas o lojista tirou o acesso a esta pessoa.
  const recusa = codigo.erroCodigo ?? chave.error;
  const suspenso = recusa instanceof ErroHttp && recusa.codigo === "ACESSO_SUSPENSO" ? recusa.message : null;
  const pedir = (esqueceu: boolean) => {
    setErro(erros.email); setErroSenha(undefined); chave.reset();
    if (!dados) return setFalhas((n) => n + 1);
    guardarEsqueceu(esqueceu);
    codigo.pedir(dados.email.toLowerCase());
  };

  return {
    suspenso, recomecar: () => { guardarTentativa(null); guardarEmail(""); setSenha(""); chave.reset(); codigo.limpar(); ir("email"); },
    // Enquanto o carro sai, ainda se vê o ecrã do código.
    conta: aberta ? null : conta, placa,
    passo, email, senha, falhas, garagem, nome: nomeDe(email),
    erro: erro ?? (passo === "codigo" ? undefined : mensagemDe(codigo.erroPedido) ?? undefined),
    erroSenha, erroEntrar: mensagemDe(chave.error), aEntrar: chave.isPending || chave.isSuccess,
    aPedir: codigo.aPedir, codigo: codigo.vista,
    alterar: (valor: string) => { guardarEmail(valor); setErro(undefined); chave.reset(); codigo.esquecerErro(); },
    escreverSenha: (valor: string) => { setSenha(valor); setErroSenha(undefined); if (chave.isError) chave.reset(); },
    /** Ao sair do campo, avisa logo se o que lá está não serve. Vazio, só avisa ao carregar no botão. */
    conferir: () => { if (email.trim()) setErro(erros.email); },
    entrar: () => {
      if (chave.isPending || chave.isSuccess) return;
      setErro(erros.email); setErroSenha(senha ? undefined : "Escreva a palavra-passe."); codigo.esquecerErro();
      if (dados && senha) chave.mutate({ email: dados.email.toLowerCase(), senha });
      else setFalhas((n) => n + 1);
    },
    comCodigo: () => pedir(false), esqueci: () => pedir(true),
  };
}
