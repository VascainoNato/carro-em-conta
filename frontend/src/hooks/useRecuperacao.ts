"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { z } from "zod";
import { regras, validar, type Erros } from "@/lib/regras";
import { pedirRecuperacao } from "@/services/conta.service";
import { guardarEmail, useEmailConta } from "@/stores/acesso.store";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import type { CampoEscolha, CampoFormulario, CampoTexto, Opcao } from "@/types/ecra.types";
import type { IdadeConta, MotivoRecuperacao, PassoRecuperacao, PedidoRecuperacao } from "@/types/recuperacao.types";
import type { Perfil } from "@/types/simulacao.types";
import { mensagemDe } from "./useCodigo";
import { usePasso } from "./usePasso";

const PASSOS = ["conta", "caso"] as const;
const VAZIO = { nome: "", tipo: "particular", nomeStand: "", nif: "", codigoPostal: "", motivo: "", criada: "", emailNovo: "", mensagem: "", confirmo: "" };
export type ValoresRecuperacao = typeof VAZIO & { emailConta: string };

const SEM_ERROS: Erros<ValoresRecuperacao> = {};
const TIPOS: Opcao<Perfil>[] = [{ valor: "particular", rotulo: "Particular" }, { valor: "lojista", rotulo: "Profissional" }];
const MOTIVOS: Opcao<MotivoRecuperacao>[] = [
  { valor: "sem-acesso", rotulo: "Já não tenho acesso a esse email" }, { valor: "mudou-emprego", rotulo: "O email era de uma empresa onde já não estou" },
  { valor: "email-errado", rotulo: "Enganei-me a escrever o email" }, { valor: "conta-usada", rotulo: "Acho que outra pessoa usa a minha conta" }, { valor: "outro", rotulo: "Outro motivo" },
];
const IDADES: Opcao<IdadeConta>[] = [
  { valor: "menos-1-mes", rotulo: "Há menos de 1 mês" }, { valor: "1-a-6-meses", rotulo: "Entre 1 e 6 meses" }, { valor: "mais-6-meses", rotulo: "Há mais de 6 meses" }, { valor: "nao-sei", rotulo: "Não me lembro" },
];
const ESCOLHA: Opcao = { valor: "", rotulo: "Escolha" };
const umDe = <T extends string>(opcoes: Opcao<T>[], mensagem: string) => z.enum(opcoes.map((o) => o.valor) as [T, ...T[]], mensagem);

const minusculas = regras.email.transform((e) => e.toLowerCase());
const PESSOA = z.object({ emailConta: minusculas, nome: regras.texto(2, 80, "Indique o nome que pôs na conta."), codigoPostal: regras.codigoPostal });
const CONTA = {
  particular: PESSOA.extend({ tipo: z.literal("particular") }),
  lojista: PESSOA.extend({ tipo: z.literal("lojista"), nomeStand: regras.texto(2, 100, "Indique o nome do stand."), nif: regras.nif }),
};
const CASO = z.object({
  motivo: umDe(MOTIVOS, "Escolha o motivo."), criada: umDe(IDADES, "Escolha uma opção. Pode ser «Não me lembro»."), emailNovo: minusculas,
  mensagem: regras.texto(20, 1000, "Conte um pouco mais: pelo menos 20 caracteres."), confirmo: regras.obrigatorio("Tem de confirmar que a conta é sua."),
});

/** Junta os dois passos. Só devolve o pedido quando não falta nada. */
export function lerRecuperacao(v: ValoresRecuperacao): { pedido?: PedidoRecuperacao; erros: Erros<ValoresRecuperacao> } {
  const conta = validar(CONTA[v.tipo as Perfil], v), caso = validar(CASO, v);
  const erros = { ...conta.erros, ...caso.erros };
  if (caso.dados && caso.dados.emailNovo === v.emailConta.trim().toLowerCase()) erros.emailNovo = "Indique um email diferente do da conta.";
  if (!conta.dados || !caso.dados || erros.emailNovo) return { erros };
  const { motivo, criada, emailNovo, mensagem } = caso.dados;
  return { erros: {}, pedido: { ...conta.dados, motivo, criada, emailNovo, mensagem } };
}

/** O pedido de quem perdeu o email da conta. Quem decide é uma pessoa: o site não diz se a conta existe. */
export function useRecuperacao() {
  const emailConta = useEmailConta();
  const { loja, escrito, erros, setEscrito, setErros, falhar, limpar: limparFormulario } = useFormulario<typeof VAZIO, Erros<ValoresRecuperacao>>(VAZIO, SEM_ERROS);
  const [pedidoPasso, ir] = usePasso(PASSOS);
  const envio = useMutation({ mutationFn: pedirRecuperacao });
  const v: ValoresRecuperacao = { ...escrito, emailConta };
  const daConta = validar(CONTA[v.tipo as Perfil], v);
  const passo: PassoRecuperacao = pedidoPasso === "caso" && daConta.dados ? "caso" : "conta";

  // Ao sair da página, limpa tudo para o formulário começar do zero.
  const limpar = useRef(() => {});
  useEffect(() => { limpar.current = () => { limparFormulario(); envio.reset(); }; });
  useEffect(() => () => limpar.current(), []);

  type Id = keyof ValoresRecuperacao;
  const texto = (id: Id, rotulo: string, extra: Partial<CampoTexto> = {}): CampoTexto => ({ id, rotulo, valor: v[id], erro: erros[id], ...extra });
  const numero = (id: Id, rotulo: string, mascara: "nif" | "codigoPostal"): CampoFormulario => ({ id, rotulo, mascara, valor: v[id], erro: erros[id] });
  const escolha = (id: Id, rotulo: string, opcoes: Opcao[]): CampoEscolha => ({ id, rotulo, opcoes, valor: v[id], erro: erros[id] });

  const linhas: (CampoTexto | CampoFormulario | CampoEscolha)[][] = passo === "conta"
    ? [
      [texto("emailConta", "Email da conta", { tipo: "email", ajuda: "O email a que já não tem acesso." })],
      [escolha("tipo", "Tipo de conta", TIPOS), texto("nome", "O seu nome", { autoComplete: "name" })],
      ...(v.tipo === "lojista" ? [[numero("nif", "NIF do stand", "nif"), texto("nomeStand", "Nome do stand", { autoComplete: "organization" })]] : []),
      [numero("codigoPostal", "Código postal que deu ao criar a conta", "codigoPostal")],
    ]
    : [
      [escolha("motivo", "Porque perdeu o acesso?", [ESCOLHA, ...MOTIVOS])],
      [escolha("criada", "Quando criou a conta?", [ESCOLHA, ...IDADES])],
      [texto("emailNovo", "Email que usa agora", { tipo: "email", autoComplete: "email", ajuda: "É para aqui que respondemos." })],
      [texto("mensagem", "O que aconteceu?", { area: true, ajuda: "Conte o que souber da conta, como a rua ou a última vez que iniciou sessão." })],
    ];

  useAcoes(loja, {
    alterar: (id: string, valor: string) => {
      const campo = id === "termos" ? "confirmo" : id;
      if (campo === "emailConta") guardarEmail(valor); else setEscrito((x) => ({ ...x, [campo]: valor }));
      setErros((x) => ({ ...x, [campo]: undefined }));
      if (envio.isError) envio.reset();
    },
    /** Ao sair de um campo, avisa logo se o que lá está não serve. Vazio, só avisa ao carregar no botão. */
    conferir: (id: string) => {
      const campo = id as Id, erro = v[campo].trim() && lerRecuperacao(v).erros[campo];
      if (erro) setErros((x) => ({ ...x, [campo]: erro }));
    },
    avancar: () => {
      if (passo === "conta") return daConta.dados ? ir("caso") : falhar(daConta.erros);
      const r = lerRecuperacao(v);
      if (r.pedido) envio.mutate(r.pedido);
      else falhar(r.erros);
    },
  });

  return {
    loja, passo, linhas, enviado: envio.isSuccess, emailNovo: escrito.emailNovo.trim(), aEnviar: envio.isPending, erro: mensagemDe(envio.error),
    termos: passo === "caso" ? { aceites: v.confirmo !== "", erro: erros.confirmo } : null,
  };
}
