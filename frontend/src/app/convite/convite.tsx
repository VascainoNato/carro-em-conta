"use client";

import { Eye, MailX } from "lucide-react";
import { Suspense } from "react";
import { CenaRegisto } from "@/components/CenaRegisto";
import { ContaAberta } from "@/components/ContaAberta";
import { EcraConta } from "@/components/EcraConta";
import { FormularioRegisto } from "@/components/FormularioRegisto";
import { useConvite } from "@/hooks/useConvite";
import { useRegisto, type ConviteRegisto } from "@/hooks/useRegisto";

const CAMINHO = "/convite";

const JaAberta = ({ loja }: { loja: string }) => (
  <EcraConta cena={<CenaRegisto perfil="lojista" nome={loja} />} titulo="Já tem uma conta aberta" texto="Saia desta conta e abra outra vez o link do convite." voltar="/painel"><ContaAberta /></EcraConta>
);

function Dados({ convite }: { convite: ConviteRegisto & { convidadoPor: string } }) {
  const { conta, linhas, passo, etapa, email, nome, loja, termos, aEnviar, erro } = useRegisto("particular", convite);
  const formulario = { loja, linhas, termos, aEnviar, erro };
  const cena = <CenaRegisto perfil="lojista" nome={nome} etapa={etapa} />;
  if (conta) return <JaAberta loja={convite.loja} />;
  if (passo !== "dados") return (
    <EcraConta cena={cena} fixo titulo="Onde mora?" texto="Serve para lhe mostrar primeiro os carros mais perto." voltar={CAMINHO}>
      <FormularioRegisto key={passo} {...formulario} botao="Entrar na loja" aEspera="A abrir a sua conta…" />
    </EcraConta>
  );
  return (
    <EcraConta cena={cena} fixo titulo={`Entre na loja ${convite.loja}`} voltar="/" texto={<><strong className="font-semibold text-foreground">{convite.convidadoPor}</strong> convidou <strong className="font-semibold wrap-anywhere text-foreground">{email}</strong> como vendedor. Preencha os seus dados para abrir a conta. Depois, entra sempre com um código enviado para este email.</>}>
      <p className="mt-5 flex items-start gap-3 rounded-xl border bg-secondary p-4"><Eye aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" /><span>O responsável da loja vê as consultas que fizer com esta conta. Não vê as suas conversas a dois com outros colegas.</span></p>
      <FormularioRegisto key={passo} {...formulario} botao="Continuar" />
    </EcraConta>
  );
}

function Ecra() {
  const { conta, convite, aCarregar, erro } = useConvite();
  const cena = <CenaRegisto perfil="lojista" nome="A loja" />;
  if (convite) return <Dados convite={convite} />;
  if (aCarregar) return <EcraConta cena={cena} titulo="A abrir o convite…" texto="Só um momento." >{null}</EcraConta>;
  if (conta) return <JaAberta loja="A loja" />;
  return <EcraConta cena={cena} icone={<MailX />} titulo="Este convite não abre" texto={erro} voltar="/">{null}</EcraConta>;
}

/** O passo vem do endereço, que só se conhece no browser. */
export function AceitarConvite() {
  return <Suspense><Ecra /></Suspense>;
}
