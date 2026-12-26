"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { ErroHttp } from "@/lib/http";
import { ajudaRua, codigoConcelho, cortar, juntarMorada, sugerirConcelhos } from "@/lib/registo";
import { regras, validar, type Erros } from "@/lib/regras";
import { requisitosDe, SENHA_NOVA } from "@/lib/senha";
import { abrirSessao, criarConta, obterConcelhos, passarALojista, verificarConta } from "@/services/conta.service";
import { guardarEmail, useEmailConta } from "@/stores/acesso.store";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { aceitarConvite } from "@/services/loja.service";
import type { Concelho, Conta, NovaConta, NovoStand, PassoRegisto } from "@/types/conta.types";
import type { CampoFormulario, CampoTexto } from "@/types/ecra.types";
import type { Preparacao } from "@/types/entrada.types";
import type { Perfil } from "@/types/simulacao.types";
import { mensagemDe, useCodigo } from "./useCodigo";
import { useCodigoPostal } from "./useCodigoPostal";
import { useConta } from "./useConta";
import { usePasso } from "./usePasso";

export interface ValoresRegisto { nome: string; email: string; senha: string; confirmar: string; nomeStand: string; nif: string; rua: string; codigoPostal: string; localidade: string; concelho: string; termos: string }
const VAZIO: Omit<ValoresRegisto, "email"> = { nome: "", senha: "", confirmar: "", nomeStand: "", nif: "", rua: "", codigoPostal: "", localidade: "", concelho: "", termos: "" };
const SEM_ERROS: Erros<ValoresRegisto> = {};
const PASSOS = ["dados", "morada", "codigo"] as const;
const ETAPAS: Record<PassoRegisto, Preparacao> = { dados: "lavar", morada: "polir", codigo: "foto" };
const EMAIL_USADO = "Já existe uma conta com este email. Entre nela ou use outro.";
const NIF_USADO = "Já existe uma conta com este NIF.";
const JA_EXISTIA = "Já tinha conta com este email, por isso entrámos nela. O nome e a morada são os que lá estavam.";
/** O tempo de o laço pousar no carro, antes de ele partir. */
export const PRENDER = 1600;

const PESSOA = z.object({ nome: regras.texto(2, 80, "Escreva o seu nome."), email: regras.email });
export const DADOS = {
  particular: PESSOA,
  lojista: PESSOA.extend({ nomeStand: regras.texto(2, 100, "Escreva o nome do stand."), nif: regras.nif }),
};
export const esquemaMorada = (concelhos: Concelho[]) => z.object({
  rua: regras.texto(3, 120, "Escreva a rua e o número."), codigoPostal: regras.codigoPostal, localidade: regras.texto(2, 60, "Escreva a localidade."),
  concelho: z.string().transform((t) => codigoConcelho(t, concelhos)).pipe(z.string("Escolha um concelho da lista.")),
  termos: regras.obrigatorio("Tem de aceitar os termos para criar conta."),
});

interface Pedido { conta: NovaConta; stand: NovoStand | null }

/** Valida tudo. Só devolve o pedido quando não falta nada. */
export function lerRegisto(perfil: Perfil, v: ValoresRegisto, concelhos: Concelho[]): { pedido?: Pedido; erros: Erros<ValoresRegisto> } {
  const d = validar(DADOS[perfil], v), s = validar(SENHA_NOVA, v), m = validar(esquemaMorada(concelhos), v);
  const stand = perfil === "lojista" ? validar(DADOS.lojista, v).dados : undefined;
  if (!d.dados || !s.dados || !m.dados) return { erros: { ...s.erros, ...d.erros, ...m.erros } };
  const { rua, codigoPostal, localidade, concelho } = m.dados;
  return { erros: {}, pedido: {
    conta: { nome: d.dados.nome, email: d.dados.email.toLowerCase(), senha: s.dados.senha, morada: { rua, codigoPostal, localidade, concelho }, aceitaTermos: true },
    stand: stand ? { nomeStand: stand.nomeStand, nif: stand.nif } : null,
  } };
}

/** Se o email já tinha conta, a API abre essa e ignora os dados novos. */
const jaExistia = (c: Conta, { conta }: Pedido) => c.nome !== conta.nome || c.morada.rua !== conta.morada.rua || c.morada.codigoPostal !== conta.morada.codigoPostal;

/** O convite de uma loja: o email já vem escolhido, e o stand é o de quem convidou. */
export interface ConviteRegisto { token: string; email: string; loja: string }

export function useRegisto(perfil: Perfil, convite?: ConviteRegisto) {
  const { conta, guardar, abrirPainel } = useConta();
  const escolhido = useEmailConta(), email = convite?.email ?? escolhido;
  const { loja, escrito, erros, setEscrito, setErros, falhar, limpar } = useFormulario<typeof VAZIO, Erros<ValoresRegisto>>(VAZIO, SEM_ERROS);
  const [feita, setFeita] = useState<{ conta: Conta; jaExistia: boolean } | null>(null);
  const [pedidoPasso, ir] = usePasso(PASSOS);
  const consulta = useQuery({ queryKey: ["concelhos"], queryFn: ({ signal }) => obterConcelhos(signal), staleTime: Infinity });
  const concelhos = consulta.data ?? [];
  const v: ValoresRegisto = { ...escrito, email };
  const { procura, procurar } = useCodigoPostal((codigoPostal, nova, anterior) => {
    setEscrito((x) => (x.codigoPostal === codigoPostal ? juntarMorada(x, nova, anterior) : x));
    setErros((x) => ({ ...x, rua: undefined, localidade: undefined, concelho: undefined }));
  });
  const daMorada = procura.codigo === v.codigoPostal ? procura : null;

  // A sessão abre antes de se juntar o stand. Se esta segunda parte falhar, repete-se só ela: o código já foi usado.
  const aberta = useRef<Conta | null>(null);
  const codigo = useCodigo<Pedido>({
    enviar: ({ conta: nova }) => criarConta(nova),
    confirmar: async (entradaId, c, { stand }) => {
      aberta.current ??= await abrirSessao(entradaId, c);
      return stand && aberta.current.tipo === "particular" ? passarALojista(stand) : aberta.current;
    },
    aoEnviar: () => ir("codigo"),
    aoConfirmar: (nova, p) => setFeita({ conta: nova, jaExistia: jaExistia(nova, p) }),
  });

  // O link do convite só foi para o email convidado, por isso não é preciso um código: a conta abre logo.
  const adesao = useMutation({
    mutationFn: ({ conta: { nome, senha, morada } }: Pedido) => aceitarConvite({ token: convite!.token, nome, senha, morada, aceitaTermos: true }),
    onSuccess: (nova) => setFeita({ conta: nova, jaExistia: false }), meta: { discreto: true },
  });

  // Um email ou um NIF que já tenha conta não passa desta etapa.
  const verificacao = useMutation({
    mutationFn: verificarConta,
    onSuccess: (r) => {
      if (!r || (r.emailLivre && r.nifLivre)) return ir("morada");
      falhar({ email: r.emailLivre ? undefined : EMAIL_USADO, nif: r.nifLivre ? undefined : NIF_USADO });
    },
  });

  const dadosCompletos = DADOS[perfil].safeParse(v).success && SENHA_NOVA.safeParse(v).success;
  // O endereço pode pedir um passo a que ainda não se chegou, por exemplo depois de atualizar a página.
  const passo: PassoRegisto = pedidoPasso !== "dados" && codigo.enviado && pedidoPasso !== "morada" ? "codigo" : pedidoPasso !== "dados" && dadosCompletos ? "morada" : "dados";
  const etapa: Preparacao = feita ? "pronto" : ETAPAS[passo];

  const terminar = useRef(() => {});
  const arrumar = useRef(() => {});
  useEffect(() => {
    terminar.current = () => { if (feita) abrirPainel(feita.conta, feita.jaExistia ? JA_EXISTIA : null); };
    arrumar.current = () => {
      const criada = feita?.conta ?? aberta.current;
      if (criada) guardar(criada);
      aberta.current = null;
      limpar(); setFeita(null); verificacao.reset(); adesao.reset(); codigo.limpar();
    };
  });
  useEffect(() => {
    if (!feita) return;
    const espera = setTimeout(() => terminar.current(), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : PRENDER);
    return () => clearTimeout(espera);
  }, [feita]);
  // Ao sair da página, limpa tudo para o formulário começar do zero.
  useEffect(() => () => arrumar.current(), []);

  /** Os erros da API vêm com o caminho do campo, como "morada.codigoPostal". */
  const erroEnvio = codigo.erroPedido ?? adesao.error;
  const doServidor = erroEnvio instanceof ErroHttp ? erroEnvio.campos : [];
  const erroDe = (id: keyof ValoresRegisto) => erros[id] ?? doServidor.find((c) => c.campo.split(".").at(-1) === id)?.mensagem;
  const texto = (id: keyof ValoresRegisto, rotulo: string, extra: Partial<CampoTexto> = {}): CampoTexto => ({ id, rotulo, valor: v[id], erro: erroDe(id), ...extra });
  const numero = (id: keyof ValoresRegisto, rotulo: string, mascara: "nif" | "codigoPostal", autoComplete?: string, ajuda?: string): CampoFormulario => ({ id, rotulo, mascara, autoComplete, ajuda, valor: v[id], erro: erroDe(id) });

  const doPerfil: (CampoTexto | CampoFormulario)[][] = perfil === "lojista"
    ? [[texto("nomeStand", "Nome do stand", { autoComplete: "organization" })], [numero("nif", "NIF do stand", "nif")], [texto("nome", "O seu nome", { autoComplete: "name" })]]
    : [[texto("nome", "O seu nome", { autoComplete: "name" })]];
  const linhas = passo === "dados"
    ? [...doPerfil, ...(convite ? [] : [[texto("email", "Email", { tipo: "email", autoComplete: "email", ajuda: "É para aqui que enviamos o código." })]]),
      [texto("senha", "Palavra-passe", { tipo: "password", autoComplete: "new-password", requisitos: requisitosDe(v.senha, v.nome) })], [texto("confirmar", "Repita a palavra-passe", { tipo: "password", autoComplete: "new-password" })]]
    : [
      // O código postal vem primeiro porque preenche o resto.
      [numero("codigoPostal", "Código postal", "codigoPostal", "postal-code", daMorada?.aviso), texto("localidade", "Localidade", { autoComplete: "address-level2" })],
      [texto("rua", "Rua e número", { autoComplete: "street-address", ajuda: daMorada ? ajudaRua(daMorada.ruas, v.rua) : undefined })],
      [texto("concelho", "Concelho", { sugestoes: sugerirConcelhos(v.concelho, concelhos), ajuda: "Escreva as primeiras letras e escolha na lista." })],
    ];
  const nomePlaca = convite ? convite.loja : perfil === "lojista" ? v.nomeStand : v.nome.trim().split(" ")[0];

  useAcoes(loja, {
    alterar: (id: string, valor: string) => {
      if (id === "email") guardarEmail(valor); else setEscrito((x) => ({ ...x, [id]: valor }));
      setErros((x) => ({ ...x, [id]: undefined }));
      codigo.esquecerErro();
      if (adesao.isError) adesao.reset();
      if (verificacao.isError) verificacao.reset();
      if (id === "codigoPostal") void procurar(valor);
    },
    /** Ao sair de um campo, avisa logo se o que lá está não serve. Vazio, só avisa ao carregar no botão. */
    conferir: (id: string) => {
      const campo = id as keyof ValoresRegisto;
      // Sem a lista de concelhos ainda não se sabe se está certo.
      if (!v[campo].trim() || (campo === "concelho" && !concelhos.length)) return;
      const erro = lerRegisto(perfil, v, concelhos).erros[campo];
      // Só acrescenta: um aviso da API, como "já existe uma conta", só sai quando se muda o campo.
      if (erro) setErros((x) => ({ ...x, [campo]: erro }));
    },
    avancar: () => {
      if (passo === "dados") {
        const { dados, erros: e } = validar(DADOS[perfil], v), s = validar(SENHA_NOVA, v);
        if (!dados || !s.dados) return falhar({ ...s.erros, ...e });
        // O email do convite já foi verificado pela API quando o link abriu.
        if (convite) return ir("morada");
        return verificacao.mutate({ email: dados.email.toLowerCase(), ...("nif" in dados && { nif: String(dados.nif) }) });
      }
      const r = lerRegisto(perfil, v, concelhos);
      if (!r.pedido) return falhar(r.erros);
      if (convite) { if (!adesao.isPending && !feita) adesao.mutate(r.pedido); } else codigo.pedir(r.pedido);
    },
  });

  return {
    // Só quem já chegou aqui com a sessão aberta.
    conta: feita ? null : conta,
    loja, passo, linhas, etapa, codigo: codigo.vista, email: email.trim(),
    nome: cortar(nomePlaca.trim()),
    termos: passo === "morada" ? { aceites: v.termos !== "", erro: erros.termos } : null,
    aEnviar: codigo.aPedir || verificacao.isPending || adesao.isPending || (!!convite && feita !== null),
    // Um erro de campo já aparece junto dele, se o campo estiver neste ecrã.
    erro: consulta.error?.message ?? verificacao.error?.message ?? (doServidor.some((c) => linhas.flat().some((l) => l.id === c.campo.split(".").at(-1))) ? null : mensagemDe(erroEnvio)),
  };
}
