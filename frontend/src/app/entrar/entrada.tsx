"use client";

import { Lock, MailCheck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ContaAberta } from "@/components/ContaAberta";
import { EcraConta } from "@/components/EcraConta";
import { FormularioCodigo } from "@/components/FormularioCodigo";
import { FormularioEntrada } from "@/components/FormularioEntrada";
import { GaragemEntrada } from "@/components/GaragemEntrada";
import { Button } from "@/components/ui/button";
import { useEntrada } from "@/hooks/useEntrada";

const LIGACAO = "foco rounded-sm font-medium text-primary underline underline-offset-4";

function Ecra() {
  const { conta, placa, suspenso, recomecar, passo, email, nome, garagem, codigo, ...formulario } = useEntrada();
  if (conta) return (
    <EcraConta titulo="A sua garagem" texto="Está dentro da sua conta." voltar="/" cena={<GaragemEntrada nome={placa ?? ""} estado="pronta" />}>
      <ContaAberta />
    </EcraConta>
  );
  if (suspenso) return (
    <EcraConta icone={<Lock />} titulo="O seu acesso está suspenso" voltar="/" texto={suspenso} cena={<GaragemEntrada nome={nome} estado="fechada" />}>
      <p role="alert" className="mt-4 text-muted-foreground">Os seus dados continuam guardados. Só o responsável da loja pode devolver o acesso.</p>
      <Button variant="outline" className="mt-6 h-12 px-5 text-base" onClick={recomecar}>Entrar com outro email</Button>
    </EcraConta>
  );
  if (passo === "codigo") return (
    <EcraConta icone={<MailCheck />} titulo="Veja o seu email" voltar="/entrar" fixo
      texto={<>Se <strong className="font-semibold wrap-anywhere text-foreground">{email.trim()}</strong> tiver conta, enviámos um código para lá. <Link href="/entrar" data-voltar="fixo" className={LIGACAO}>Corrigir o email</Link></>}
      cena={<GaragemEntrada nome={nome} estado={garagem} falhas={codigo.falhas} />}>
      <FormularioCodigo {...codigo} botao="Abrir a garagem" />
      <p className="mt-3 text-muted-foreground">Ainda não tem conta? <Link href="/criar-conta" className={LIGACAO}>Criar conta</Link></p>
    </EcraConta>
  );
  return (
    <EcraConta titulo="Entre na sua garagem" texto="A chave é o seu email. Não precisa de palavra-passe." voltar="/" cena={<GaragemEntrada nome={nome} estado={garagem} />}>
      <FormularioEntrada {...formulario} email={email} />
    </EcraConta>
  );
}

/** O passo vem do endereço, que só se conhece no browser. */
export function Entrada() {
  return <Suspense><Ecra /></Suspense>;
}
