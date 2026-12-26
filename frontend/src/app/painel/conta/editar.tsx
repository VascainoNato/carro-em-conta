"use client";

import { CircleCheck, Info, KeyRound, Store } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { CenaRegisto } from "@/components/CenaRegisto";
import { EcraConta } from "@/components/EcraConta";
import { EcraErro } from "@/components/EcraErro";
import { FormularioRegisto } from "@/components/FormularioRegisto";
import { SemSessao } from "@/components/SemSessao";
import { Seletor } from "@/components/Seletor";
import { Janela } from "@/components/Janela";
import { Button, buttonVariants } from "@/components/ui/button";
import { useEditarConta } from "@/hooks/useEditarConta";
import { referenciaDe } from "@/hooks/useErro";

const CENA = { particular: "A sua garagem", lojista: "O seu stand" };

/** Mudar os dados da conta. O letreiro da casa, ou do stand, acompanha o que se escreve. */
export function EditarConta() {
  const { conta, aCarregar, erroConta, repetir, tipo, tipos, perfil, loja, fecho, mudarTipo, nome, perdeStand, guardado, formulario } = useEditarConta();
  if (!conta && erroConta) return <EcraErro referencia={referenciaDe(erroConta)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A abrir a sua conta…" titulo="Entre para editar a sua conta" />;
  const nota = guardado ? <p role="status" className="flex items-start gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium"><CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-bom" />{guardado}</p>
    : perdeStand ? <p role="status" className="flex items-start gap-3 rounded-xl border border-primary/40 bg-secondary p-4"><Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />Ao guardar, apagamos o nome do stand e o NIF, e a loja fecha, com o chat e os convites.</p> : null;
  return (
    <EcraConta titulo="Editar conta" voltar="/painel" fixo cena={<CenaRegisto titulo={CENA[perfil]} perfil={perfil} nome={nome} etapa="oficina" />}
      texto={<>Entra com <strong className="font-semibold wrap-anywhere text-foreground">{conta.email}</strong>. O email não se muda aqui.</>}>
      {tipos.length > 0 && <div className="mt-7 -mb-2"><Seletor nome="tipo-conta" legenda="Tipo de conta" opcoes={tipos} valor={tipo} mudar={mudarTipo} /></div>}
      {loja && <p className="mt-5 flex items-start gap-3 rounded-xl border bg-card p-4"><Store aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" /><span>É vendedor na loja <strong className="font-semibold">{loja}</strong>. Os dados da loja são do responsável.</span></p>}
      <FormularioRegisto {...formulario} termos={null} nota={nota} botao="Guardar alterações" aEspera="A guardar…" />
      <div className="mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t pt-6">
        <div><h2 className="font-sans text-lg font-semibold">Palavra-passe</h2><p className="text-muted-foreground">{conta.temSenha ? "Já tem uma definida." : "Ainda entra só com código."}</p></div>
        <Link href="/painel/conta/senha" className={cn(buttonVariants({ variant: "outline" }), "h-11 gap-2 px-4 text-base")}><KeyRound aria-hidden className="size-5" />{conta.temSenha ? "Mudar" : "Criar"}</Link>
      </div>
      <Janela aberta={fecho.aberta} fechar={fecho.cancelar} titulo="Fechar a loja?" texto="Os seus vendedores ficam sem loja. As conversas, os ficheiros e os convites são apagados, e não é possível voltar atrás.">
        <p className="mb-5">Cada vendedor fica com a conta dele, como particular, e com as consultas que fez.</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="destructive" className="h-12 px-5 text-base" onClick={fecho.confirmar} disabled={fecho.aFechar}>{fecho.aFechar ? "A fechar…" : "Fechar a loja"}</Button>
          <Button variant="outline" className="h-12 px-5 text-base" onClick={fecho.cancelar} disabled={fecho.aFechar}>Cancelar</Button>
        </div>
      </Janela>
    </EcraConta>
  );
}
