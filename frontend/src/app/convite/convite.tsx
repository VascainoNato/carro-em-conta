"use client";

import { Eye, MailX } from "lucide-react";
import { Suspense } from "react";
import { CenaRegisto } from "@/components/cenas/CenaRegisto";
import { ContaAberta } from "@/components/ecras/ContaAberta";
import { EcraConta } from "@/components/ecras/EcraConta";
import { FormularioRegisto } from "@/components/formularios/FormularioRegisto";
import { useConvite } from "@/hooks/useConvite";
import { useRegisto, type ConviteRegisto } from "@/hooks/useRegisto";
import type { ConviteAberto } from "@/types/loja.types";

const CAMINHO = "/convite";

const JaAberta = ({ loja }: { loja: string }) => (
  <EcraConta cena={<CenaRegisto perfil="lojista" nome={loja} />} titulo="Já tem sessão iniciada" texto="Termine a sessão e abra novamente o link do convite." voltar="/painel"><ContaAberta /></EcraConta>
);

function Dados({ convite }: { convite: ConviteRegisto & Pick<ConviteAberto, "convidadoPor" | "funcao"> }) {
  const { conta, linhas, passo, etapa, email, nome, loja, termos, aEnviar, erro } = useRegisto("particular", convite);
  const formulario = { loja, linhas, termos, aEnviar, erro };
  const cena = <CenaRegisto perfil="lojista" nome={nome} etapa={etapa} />;
  if (conta) return <JaAberta loja={convite.loja} />;
  if (passo !== "dados") return (
    <EcraConta cena={cena} fixo titulo="Qual é a sua morada?" texto="Serve para lhe mostrar primeiro os veículos mais próximos de si." voltar={CAMINHO}>
      <FormularioRegisto key={passo} {...formulario} botao="Aceitar convite" aEspera="A carregar a sua conta…" />
    </EcraConta>
  );
  return (
    <EcraConta cena={cena} fixo titulo={`Junte-se à loja ${convite.loja}`} voltar="/" texto={<><strong className="font-semibold text-foreground">{convite.convidadoPor}</strong> convidou <strong className="font-semibold wrap-anywhere text-foreground">{email}</strong> como {convite.funcao}. Preencha os seus dados para criar a conta. Depois, inicia sessão com um código enviado para este email.</>}>
      <p className="mt-5 flex items-start gap-3 rounded-xl border bg-secondary p-4"><Eye aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" /><span>O responsável e os gerentes da loja veem as consultas que fizer com esta conta. Não veem as suas conversas privadas com outros colegas.</span></p>
      <FormularioRegisto key={passo} {...formulario} botao="Continuar" />
    </EcraConta>
  );
}

function Ecra() {
  const { conta, convite, aCarregar, erro } = useConvite();
  const cena = <CenaRegisto perfil="lojista" nome="A loja" />;
  if (convite) return <Dados convite={convite} />;
  if (aCarregar) return <EcraConta cena={cena} titulo="A carregar o convite…" texto="Só um momento." >{null}</EcraConta>;
  if (conta) return <JaAberta loja="A loja" />;
  return <EcraConta cena={cena} icone={<MailX />} titulo="Não foi possível abrir o convite" texto={erro} voltar="/">{null}</EcraConta>;
}

/** O passo vem do endereço, que só se conhece no browser. */
export function AceitarConvite() {
  return <Suspense><Ecra /></Suspense>;
}
