"use client";

import { CircleCheck, Info } from "lucide-react";
import { CenaRegisto } from "@/components/CenaRegisto";
import { EcraConta } from "@/components/EcraConta";
import { EcraErro } from "@/components/EcraErro";
import { FormularioRegisto } from "@/components/FormularioRegisto";
import { SemSessao } from "@/components/SemSessao";
import { Seletor } from "@/components/Seletor";
import { useEditarConta } from "@/hooks/useEditarConta";
import { referenciaDe } from "@/hooks/useErro";

const CENA = { particular: "A sua garagem", lojista: "O seu stand" };

/** Mudar os dados da conta. O letreiro da casa, ou do stand, acompanha o que se escreve. */
export function EditarConta() {
  const { conta, aCarregar, erroConta, repetir, tipo, tipos, mudarTipo, nome, perdeStand, guardado, formulario } = useEditarConta();
  if (!conta && erroConta) return <EcraErro referencia={referenciaDe(erroConta)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A abrir a sua conta…" titulo="Entre para editar a sua conta" />;
  const nota = guardado ? <p role="status" className="flex items-start gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium"><CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-bom" />{guardado}</p>
    : perdeStand ? <p role="status" className="flex items-start gap-3 rounded-xl border border-primary/40 bg-secondary p-4"><Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />Ao guardar, apagamos o nome do stand e o NIF.</p> : null;
  return (
    <EcraConta titulo="Editar conta" voltar="/painel" fixo cena={<CenaRegisto titulo={CENA[tipo]} perfil={tipo} nome={nome} etapa="oficina" />}
      texto={<>Entra com <strong className="font-semibold wrap-anywhere text-foreground">{conta.email}</strong>. O email não se muda aqui.</>}>
      <div className="mt-7 -mb-2"><Seletor nome="tipo-conta" legenda="Tipo de conta" opcoes={tipos} valor={tipo} mudar={mudarTipo} /></div>
      <FormularioRegisto {...formulario} termos={null} nota={nota} botao="Guardar alterações" aEspera="A guardar…" />
    </EcraConta>
  );
}
