"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { ErroHttp } from "@/lib/http";
import { validar, type Erros } from "@/lib/regras";
import { requisitosDe, SENHA_NOVA } from "@/lib/senha";
import { definirSenha } from "@/services/conta.service";
import { guardarSemAntiga, useSemAntiga } from "@/stores/acesso.store";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import type { CampoTexto } from "@/types/ecra.types";
import { mensagemDe } from "./useCodigo";
import { useConta } from "./useConta";

const VAZIO = { atual: "", senha: "", confirmar: "" };
type Valores = typeof VAZIO;
const SEM_ERROS: Erros<Valores> = {};

/** Criar ou mudar a palavra-passe de quem já está dentro da conta. */
export function useSenha() {
  const { conta, guardar, aCarregar, erro: erroConta, repetir } = useConta();
  const { loja, escrito: v, erros, setEscrito, setErros, falhar, limpar } = useFormulario<Valores, Erros<Valores>>(VAZIO, SEM_ERROS);
  // Quem acabou de entrar com um código já provou quem é.
  const semAntiga = useSemAntiga(), pedeAtual = !!conta?.temSenha && !semAntiga;
  const envio = useMutation({
    mutationFn: definirSenha, meta: { discreto: true },
    onSuccess: (nova) => { guardar(nova); guardarSemAntiga(false); limpar(); },
    // Passou demasiado tempo desde o código: a API volta a pedir a antiga.
    onError: (e) => { if (e instanceof ErroHttp && e.campos.some((c) => c.campo === "atual")) guardarSemAntiga(false); },
  });
  const { reset } = envio;
  useEffect(() => () => { limpar(); reset(); }, [limpar, reset]);

  const doServidor = envio.error instanceof ErroHttp ? envio.error.campos : [];
  const lerErros = () => ({ ...(pedeAtual && !v.atual && { atual: "Escreva a palavra-passe atual." }), ...validar(SENHA_NOVA, { ...v, nome: conta?.nome ?? "" }).erros }) as Erros<Valores>;
  const campo = (id: keyof Valores, rotulo: string, autoComplete: string): CampoTexto => ({ id, rotulo, tipo: "password", autoComplete, valor: v[id], erro: erros[id] ?? doServidor.find((c) => c.campo === id)?.mensagem });

  useAcoes(loja, {
    alterar: (id, valor) => { setEscrito((x) => ({ ...x, [id]: valor })); setErros((x) => ({ ...x, [id]: undefined })); if (!envio.isIdle) reset(); },
    conferir: (id) => { const c = id as keyof Valores; if (v[c]) setErros((x) => ({ ...x, [c]: lerErros()[c] })); },
    avancar: () => {
      if (envio.isPending) return;
      const e = lerErros();
      if (Object.keys(e).length) return falhar(e);
      envio.mutate({ senha: v.senha, ...(pedeAtual && { atual: v.atual }) });
    },
  });

  return {
    conta, aCarregar, erroConta, repetir, tinha: !!conta?.temSenha, guardada: envio.isSuccess,
    formulario: {
      loja, aEnviar: envio.isPending, erro: doServidor.length ? null : mensagemDe(envio.error),
      linhas: [
        ...(pedeAtual ? [[campo("atual", "Palavra-passe atual", "current-password")]] : []),
        [{ ...campo("senha", "Palavra-passe nova", "new-password"), requisitos: requisitosDe(v.senha, conta?.nome ?? "") }],
        [campo("confirmar", "Repita a palavra-passe", "new-password")],
      ],
    },
  };
}
