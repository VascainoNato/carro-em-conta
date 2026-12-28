"use client";

import { CircleCheck, Info, Store } from "lucide-react";
import { CenaRegisto } from "@/components/cenas/CenaRegisto";
import { EcraConta } from "@/components/ecras/EcraConta";
import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { FormularioRegisto } from "@/components/formularios/FormularioRegisto";
import { SemSessao } from "@/components/ecras/SemSessao";
import { Seletor } from "@/components/campos/Seletor";
import { Preferencias } from "@/components/conta/Preferencias";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { Button } from "@/components/ui/button";
import { useEditarConta } from "@/hooks/useEditarConta";
import { useSeparadorConta } from "@/hooks/usePreferencias";
import { referenciaDe } from "@/hooks/useErro";

const CENA = { particular: "A sua garagem", lojista: "O seu stand" };

const escondido = (sim: boolean) => ({ inert: sim, className: `min-w-0 ${sim ? "invisible max-lg:hidden" : ""}` });

/** Mudar os dados da conta. O letreiro da casa, ou do stand, acompanha o que se escreve. */
export function EditarConta() {
  const { conta, aCarregar, erroConta, repetir, tipo, tipos, perfil, loja, fecho, mudarTipo, nome, perdeStand, guardado, formulario } = useEditarConta();
  const { separador, separadores, mudar } = useSeparadorConta();
  if (!conta && erroConta) return <ErroNaPagina referencia={referenciaDe(erroConta)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar a sua conta…" titulo="Inicie sessão para editar a sua conta" />;
  const nota = guardado ? <p role="status" className="flex items-start gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium"><CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-bom" />{guardado}</p>
    : perdeStand ? <p role="status" className="flex items-start gap-3 rounded-xl border border-primary/40 bg-secondary p-4"><Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />Ao guardar, eliminamos o nome do stand e o NIF, e a loja fecha, com o chat e os convites.</p> : null;
  return (
    <EcraConta titulo={separador === "preferencias" ? "Preferências" : "Editar conta"} voltar="/painel" fixo cena={<CenaRegisto titulo={CENA[perfil]} perfil={perfil} nome={nome} etapa="oficina" />}
      etapas={separadores && <div data-separadores><Seletor nome="separador-conta" legenda="O que quer ver" opcoes={separadores} valor={separador} mudar={mudar} /></div>}
      texto={separador === "preferencias" ? "Cada escolha fica logo guardada." : <>Inicia sessão com <strong className="font-semibold wrap-anywhere text-foreground">{conta.email}</strong>. O email não pode ser alterado aqui.</>}>
      {/* No computador, os dois ocupam o mesmo lugar: ao trocar, o título e a cena não saltam. O que está escrito também não se perde. */}
      <div className="grid *:col-start-1 *:row-start-1">
      {separadores && <div {...escondido(separador !== "preferencias")}><Preferencias /></div>}
      <div {...escondido(separador !== "dados")}>
      {tipos.length > 0 && <div className="mt-7 -mb-2"><Seletor nome="tipo-conta" legenda="Tipo de conta" opcoes={tipos} valor={tipo} mudar={mudarTipo} /></div>}
      {loja && <p className="mt-5 flex items-start gap-3 rounded-xl border bg-card p-4"><Store aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" /><span>É {loja.funcao} na loja <strong className="font-semibold">{loja.nome}</strong>. Só o responsável pode alterar os dados da loja.</span></p>}
      <FormularioRegisto {...formulario} termos={null} nota={nota} botao="Guardar alterações" aEspera="A guardar…" />
      </div>
      </div>
      <Janela aberta={fecho.aberta} fechar={fecho.cancelar} titulo="Fechar a loja?" texto="A sua equipa fica sem loja. As conversas, os ficheiros e os convites são eliminados. Não é possível anular esta ação.">
        <p className="mb-5">Cada pessoa mantém a própria conta, como particular, e as consultas que fez.</p>
        <BotoesJanela>
          <Button variant="discreto" className="h-12 px-5 text-base" onClick={fecho.cancelar} disabled={fecho.aFechar}>Cancelar</Button>
          <Button variant="perigo" className="h-12 px-5 text-base" onClick={fecho.confirmar} disabled={fecho.aFechar}>{fecho.aFechar ? "A fechar…" : "Fechar a loja"}</Button>
        </BotoesJanela>
      </Janela>
    </EcraConta>
  );
}
