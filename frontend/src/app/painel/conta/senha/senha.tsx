"use client";

import { CircleCheck, KeyRound } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { CenaRegisto } from "@/components/CenaRegisto";
import { EcraConta } from "@/components/EcraConta";
import { EcraErro } from "@/components/EcraErro";
import { FormularioRegisto } from "@/components/FormularioRegisto";
import { SemSessao } from "@/components/SemSessao";
import { buttonVariants } from "@/components/ui/button";
import { referenciaDe } from "@/hooks/useErro";
import { useSenha } from "@/hooks/useSenha";
import { perfilDe } from "@/lib/permissoes";
import { cortar } from "@/lib/registo";

export function MudarSenha() {
  const { conta, aCarregar, erroConta, repetir, tinha, guardada, formulario } = useSenha();
  if (!conta && erroConta) return <EcraErro referencia={referenciaDe(erroConta)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A abrir a sua conta…" titulo="Entre para mudar a palavra-passe" />;
  const cena = <CenaRegisto titulo="Uma chave nova" perfil={perfilDe(conta)} nome={cortar(conta.loja?.nome ?? conta.nome.split(" ")[0])} etapa="oficina" />;
  if (guardada) return (
    <EcraConta cena={cena} icone={<CircleCheck />} titulo="Palavra-passe guardada" texto="Da próxima vez, entre com o seu email e esta palavra-passe. Se tinha a conta aberta noutros aparelhos, saiu deles." voltar="/painel" fixo>
      <Link href="/painel" className={cn(buttonVariants(), "mt-7 h-13 w-full text-lg")}>Ir para o painel</Link>
    </EcraConta>
  );
  return (
    <EcraConta cena={cena} icone={<KeyRound />} titulo={tinha ? "Mudar a palavra-passe" : "Criar a palavra-passe"} voltar="/painel/conta" fixo
      texto={<>Para a conta <strong className="font-semibold wrap-anywhere text-foreground">{conta.email}</strong>.</>}>
      <FormularioRegisto {...formulario} termos={null} botao="Guardar palavra-passe" aEspera="A guardar…" />
    </EcraConta>
  );
}
