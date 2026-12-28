"use client";

import { Lock, MailCheck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ContaAberta } from "@/components/ecras/ContaAberta";
import { EcraConta } from "@/components/ecras/EcraConta";
import { FormularioCodigo } from "@/components/formularios/FormularioCodigo";
import { FormularioEntrada } from "@/components/formularios/FormularioEntrada";
import { GaragemEntrada } from "@/components/cenas/GaragemEntrada";
import { Button } from "@/components/ui/button";
import { useEntrada } from "@/hooks/useEntrada";

const LIGACAO = "foco rounded-sm font-medium text-primary underline underline-offset-4";

function Ecra() {
  const { conta, placa, suspenso, recomecar, passo, email, nome, garagem, codigo, ...formulario } = useEntrada();
  if (conta) return (
    <EcraConta titulo="A sua conta" texto="Já tem sessão iniciada." voltar="/" cena={<GaragemEntrada nome={placa ?? ""} estado="pronta" />}>
      <ContaAberta />
    </EcraConta>
  );
  if (suspenso) return (
    <EcraConta icone={<Lock />} titulo="O seu acesso está suspenso" voltar="/" texto={suspenso} cena={<GaragemEntrada nome={nome} estado="fechada" />}>
      <p role="alert" className="mt-4 text-muted-foreground">Os seus dados continuam guardados. Só o responsável da loja pode restabelecer o acesso.</p>
      <Button variant="outline" className="mt-6 h-12 px-5 text-base" onClick={recomecar}>Iniciar sessão com outro email</Button>
    </EcraConta>
  );
  if (passo === "codigo") return (
    <EcraConta icone={<MailCheck />} titulo="Verifique o seu email" voltar="/entrar" fixo
      texto={<>Se <strong className="font-semibold wrap-anywhere text-foreground">{email.trim()}</strong> tiver conta, enviámos um código de confirmação para esse endereço. <Link href="/entrar" data-voltar="fixo" className={LIGACAO}>Corrigir o email</Link></>}
      cena={<GaragemEntrada nome={nome} estado={garagem} falhas={codigo.falhas} />}>
      <FormularioCodigo {...codigo} botao="Iniciar sessão" />
      <p className="mt-3 text-muted-foreground">Ainda não tem conta? <Link href="/criar-conta" className={LIGACAO}>Criar conta</Link></p>
    </EcraConta>
  );
  return (
    <EcraConta titulo="Aceda à sua conta" texto="Enviamos um código de confirmação para o seu email. Não precisa de palavra-passe." voltar="/" cena={<GaragemEntrada nome={nome} estado={garagem} />}>
      <FormularioEntrada {...formulario} email={email} />
    </EcraConta>
  );
}

/** O passo vem do endereço, que só se conhece no browser. */
export function Entrada() {
  return <Suspense><Ecra /></Suspense>;
}
