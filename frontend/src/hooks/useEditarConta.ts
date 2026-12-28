"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ErroHttp } from "@/lib/http";
import { ajudaRua, cortar, juntarMorada, nomeConcelho, sugerirConcelhos } from "@/lib/registo";
import { FUNCOES } from "@/lib/equipa";
import { daEquipa, perfilDe, pode } from "@/lib/permissoes";
import { validar, type Erros } from "@/lib/regras";
import { alterarConta, obterConcelhos, passarALojista, passarAParticular } from "@/services/conta.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import type { AlteracaoConta, Concelho, Conta, NovoStand } from "@/types/conta.types";
import type { CampoFormulario, CampoTexto, Opcao } from "@/types/ecra.types";
import type { Perfil } from "@/types/simulacao.types";
import { useCodigoPostal } from "./useCodigoPostal";
import { useConta } from "./useConta";
import { DADOS, esquemaMorada } from "./useRegisto";

export interface ValoresConta { tipo: Perfil; nome: string; nomeStand: string; nif: string; rua: string; codigoPostal: string; localidade: string; concelho: string }
type Campo = Exclude<keyof ValoresConta, "tipo">;

const POR_MUDAR: Partial<ValoresConta> = {};
const SEM_ERROS: Erros<ValoresConta> = {};
const TIPOS: Opcao<Perfil>[] = [{ valor: "particular", rotulo: "Particular" }, { valor: "lojista", rotulo: "Profissional" }];
const PESSOA = { particular: DADOS.particular.omit({ email: true }), lojista: DADOS.lojista.omit({ email: true }) };

const valoresDaConta = (c: Conta): ValoresConta => ({
  // O vendedor só tem dados de pessoa: o stand é do lojista.
  tipo: c.tipo === "lojista" ? "lojista" : "particular", nome: c.nome, nomeStand: c.stand?.nome ?? "", nif: c.stand?.nif ?? "",
  rua: c.morada.rua, codigoPostal: c.morada.codigoPostal, localidade: c.morada.localidade, concelho: nomeConcelho(c.morada.concelho),
});

/** Só segue o que mudou. "stand" a null apaga o stand e o NIF. */
export interface Mudancas { dados?: AlteracaoConta; stand?: NovoStand | null; /** A pessoa já confirmou que a loja e o chat acabam. */ fecharLoja?: boolean }

export function lerMudancas(conta: Conta, v: ValoresConta, concelhos: Concelho[]): { mudancas?: Mudancas; erros: Erros<ValoresConta> } {
  const p = validar(PESSOA[v.tipo], v), m = validar(esquemaMorada(concelhos).omit({ termos: true }), v);
  const s = v.tipo === "lojista" ? validar(PESSOA.lojista, v).dados : null;
  if (!p.dados || !m.dados || s === undefined) return { erros: { ...p.erros, ...m.erros } };
  const { rua, codigoPostal, localidade, concelho } = m.dados, antes = conta.morada;
  const morada = rua !== antes.rua || codigoPostal !== antes.codigoPostal || localidade !== antes.localidade || concelho !== antes.concelho.codigo;
  const nome = p.dados.nome !== conta.nome;
  return { erros: {}, mudancas: {
    ...((nome || morada) && { dados: { ...(nome && { nome: p.dados.nome }), ...(morada && { morada: { rua, codigoPostal, localidade, concelho } }) } }),
    ...(s ? (s.nomeStand !== conta.stand?.nome || s.nif !== conta.stand.nif) && { stand: { nomeStand: s.nomeStand, nif: s.nif } } : conta.tipo === "lojista" && { stand: null }),
  } };
}

/** Editar a conta aberta. O email é a chave para entrar e não se muda aqui. */
export function useEditarConta() {
  const { conta, guardar, aCarregar, erro: erroConta, repetir } = useConta();
  // Guarda só o que a pessoa mexeu; o resto vem sempre da conta.
  const { loja, escrito, erros, setEscrito, setErros, falhar, limpar } = useFormulario<Partial<ValoresConta>, Erros<ValoresConta>>(POR_MUDAR, SEM_ERROS);
  const [aviso, setAviso] = useState<string | null>(null);
  const consulta = useQuery({ queryKey: ["concelhos"], queryFn: ({ signal }) => obterConcelhos(signal), staleTime: Infinity });
  // Sem a lista, o concelho que já lá estava continua a servir.
  const concelhos = consulta.data ?? (conta ? [conta.morada.concelho] : []);
  const daConta = conta && valoresDaConta(conta);
  const v = daConta && { ...daConta, ...escrito };

  const { procura, procurar } = useCodigoPostal((codigoPostal, nova, anterior) => {
    if (!daConta) return;
    setEscrito((x) => {
      const agora = { ...daConta, ...x };
      // Sem resposta, fica o que lá está: a morada guardada não se apaga por causa de uma procura.
      if (agora.codigoPostal !== codigoPostal || !nova.localidade) return x;
      const daMesma = codigoPostal === daConta.codigoPostal;
      const livre = (id: "rua" | "localidade" | "concelho") => (agora[id] === daConta[id] ? "" : agora[id]);
      // A morada guardada era do código anterior, por isso dá lugar à nova. De volta ao código guardado, volta também ela.
      const { rua, localidade, concelho } = juntarMorada({ rua: livre("rua"), localidade: livre("localidade"), concelho: livre("concelho") }, daMesma ? daConta : nova, anterior);
      return { ...x, rua, localidade, concelho };
    });
    setErros((x) => ({ ...x, rua: undefined, localidade: undefined, concelho: undefined }));
  });
  const daMorada = v && procura.codigo === v.codigoPostal ? procura : null;

  const envio = useMutation({
    mutationFn: async ({ dados, stand, fecharLoja }: Mudancas) => {
      // O tipo vai primeiro porque o NIF pode ser recusado. Cada parte guarda-se logo: se a segunda falhar, repete-se só ela.
      if (stand !== undefined) guardar(await (stand ? passarALojista(stand) : passarAParticular(fecharLoja)));
      if (dados) guardar(await alterarConta(dados));
    },
    onSuccess: () => { setEscrito({}); setErros({}); setAviso("Alterações guardadas."); },
    meta: { discreto: true },
  });
  const { reset } = envio;
  const temEquipa = envio.error instanceof ErroHttp && envio.error.codigo === "LOJA_COM_EQUIPA";
  // Ao sair da página, o que não se guardou perde-se.
  useEffect(() => () => { limpar(); setAviso(null); reset(); }, [limpar, reset]);

  const doServidor = envio.error instanceof ErroHttp ? envio.error.campos : [];
  const erroDe = (id: Campo) => erros[id] ?? doServidor.find((c) => c.campo.split(".").at(-1) === id)?.mensagem;
  const mudar = (parte: Partial<ValoresConta>) => { setEscrito((x) => ({ ...x, ...parte })); setAviso(null); if (envio.isError) reset(); };

  function montarLinhas(x: ValoresConta) {
    const texto = (id: Campo, rotulo: string, extra: Partial<CampoTexto> = {}): CampoTexto => ({ id, rotulo, valor: x[id], erro: erroDe(id), ...extra });
    const numero = (id: Campo, rotulo: string, mascara: "nif" | "codigoPostal", autoComplete?: string, ajuda?: string): CampoFormulario => ({ id, rotulo, mascara, autoComplete, ajuda, valor: x[id], erro: erroDe(id) });
    return [
      ...(x.tipo === "lojista" ? [[texto("nomeStand", "Nome do stand", { autoComplete: "organization" })], [numero("nif", "NIF do stand", "nif")]] : []),
      [texto("nome", "O seu nome", { autoComplete: "name" })],
      [numero("codigoPostal", "Código postal", "codigoPostal", "postal-code", daMorada?.aviso), texto("localidade", "Localidade", { autoComplete: "address-level2" })],
      [texto("rua", "Rua e número", { autoComplete: "street-address", ajuda: daMorada ? ajudaRua(daMorada.ruas, x.rua) : undefined })],
      [texto("concelho", "Concelho", { sugestoes: sugerirConcelhos(x.concelho, concelhos), ajuda: "Escreva as primeiras letras e escolha na lista." })],
    ];
  }
  const linhas = v ? montarLinhas(v) : [];
  const nomePlaca = v ? (v.tipo === "lojista" ? v.nomeStand : conta?.loja && daEquipa(conta) ? conta.loja.nome : v.nome.trim().split(" ")[0]) : "";

  useAcoes(loja, {
    alterar: (id: string, valor: string) => {
      mudar({ [id]: valor });
      setErros((x) => ({ ...x, [id]: undefined }));
      if (id === "codigoPostal") void procurar(valor);
    },
    /** Ao sair de um campo, avisa logo se o que lá está não serve. Vazio, só avisa ao guardar. */
    conferir: (id: string) => {
      const campo = id as Campo;
      if (!conta || !v || !v[campo].trim()) return;
      const erro = lerMudancas(conta, v, concelhos).erros[campo];
      if (erro) setErros((x) => ({ ...x, [campo]: erro }));
    },
    avancar: () => {
      if (!conta || !v || envio.isPending) return;
      const r = lerMudancas(conta, v, concelhos);
      if (!r.mudancas) return falhar(r.erros);
      if (r.mudancas.dados || r.mudancas.stand !== undefined) return envio.mutate(r.mudancas);
      setEscrito({});
      setAviso("Não há alterações para guardar.");
    },
  });

  return {
    conta, aCarregar, erroConta, repetir,
    tipo: v?.tipo ?? "particular", tipos: pode(conta, "conta:tipo") ? TIPOS : [], perfil: daEquipa(conta) ? perfilDe(conta) : v?.tipo ?? "particular",
    loja: conta?.loja && daEquipa(conta) ? { nome: conta.loja.nome, funcao: FUNCOES[conta.tipo].toLowerCase() } : null, nome: cortar(nomePlaca.trim()),
    mudarTipo: (tipo: Perfil) => { mudar({ tipo }); setErros({}); },
    /** Antes de guardar, para ninguém perder os dados do stand sem saber. */
    perdeStand: conta?.tipo === "lojista" && v?.tipo === "particular",
    /** Só quando a loja tem equipa: pergunta antes de a fechar. */
    fecho: { aberta: temEquipa || (envio.isPending && !!envio.variables.fecharLoja), aFechar: envio.isPending, cancelar: reset, confirmar: () => { if (envio.variables) envio.mutate({ ...envio.variables, fecharLoja: true }); } },
    guardado: aviso,
    formulario: {
      loja, linhas, aEnviar: envio.isPending,
      // Um erro de campo já aparece junto dele.
      erro: doServidor.some((c) => linhas.flat().some((l) => l.id === c.campo.split(".").at(-1))) || temEquipa ? null : envio.error?.message ?? null,
    },
  };
}
