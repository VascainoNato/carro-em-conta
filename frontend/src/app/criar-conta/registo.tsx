"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CenaRegisto } from "@/components/cenas/CenaRegisto";
import { ContaAberta } from "@/components/ecras/ContaAberta";
import { EcraConta } from "@/components/ecras/EcraConta";
import { Etapas } from "@/components/formularios/Etapas";
import { FormularioCodigo } from "@/components/formularios/FormularioCodigo";
import { FormularioRegisto } from "@/components/formularios/FormularioRegisto";
import { useRegisto } from "@/hooks/useRegisto";
import { caminhoRegisto, montarEtapasRegisto } from "@/lib/registo";
import type { Perfil } from "@/types/simulacao.types";

const DADOS = {
  particular: { titulo: "Os seus dados", texto: "O email serve para iniciar sessão. Não precisa de palavra-passe." },
  lojista: { titulo: "Os dados do seu stand", texto: "O email serve para iniciar sessão. Não precisa de palavra-passe." },
};
const MORADA = { particular: "Qual é a sua morada?", lojista: "Onde fica o stand?" };

function Ecra({ perfil }: { perfil: Perfil }) {
  const { conta, linhas, passo, etapa, codigo, email, nome, ...formulario } = useRegisto(perfil);
  const caminho = caminhoRegisto(perfil);
  const comum = {
    cena: <CenaRegisto perfil={perfil} nome={nome} etapa={etapa} />,
    etapas: <Etapas compacta etapas={montarEtapasRegisto(etapa === "pronto" ? "pronto" : passo, perfil)} />, fixo: true,
  };
  if (conta) return <EcraConta {...comum} etapas={undefined} titulo="Já tem sessão iniciada" texto="Para criar outra conta, termine primeiro esta sessão." voltar="/" fixo={false}><ContaAberta /></EcraConta>;
  if (passo === "codigo") return (
    <EcraConta {...comum} icone={<MailCheck />} titulo="Verifique o seu email" voltar={`${caminho}?passo=morada`}
      texto={<>Enviámos um código de confirmação para <strong className="font-semibold wrap-anywhere text-foreground">{email}</strong>. <Link href={caminho} data-voltar="fixo" className="foco rounded-sm font-medium text-primary underline underline-offset-4">Corrigir o email</Link></>}>
      <FormularioCodigo {...codigo} botao="Criar conta" />
    </EcraConta>
  );
  const textos = passo === "dados" ? DADOS[perfil] : { titulo: MORADA[perfil], texto: "Falta só a morada e o código." };
  return (
    <EcraConta {...comum} {...textos} voltar={passo === "dados" ? "/criar-conta" : caminho}>
      <FormularioRegisto key={passo} {...formulario} linhas={linhas} botao={passo === "dados" ? "Continuar" : "Enviar código"} />
      {passo === "dados" && <p className="mt-5 text-muted-foreground">Já tem conta? <Link href="/entrar" className="foco rounded-sm font-medium text-primary underline underline-offset-4">Iniciar sessão</Link></p>}
    </EcraConta>
  );
}

/** O passo vem do endereço, que só se conhece no browser. */
export function Registo({ perfil }: { perfil: Perfil }) {
  return <Suspense fallback={<Etapas compacta etapas={montarEtapasRegisto("dados", perfil)} />}><Ecra perfil={perfil} /></Suspense>;
}
