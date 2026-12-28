"use client";

import { MailCheck } from "lucide-react";
import { cn } from "cn";
import { Suspense } from "react";
import { CenaAvaria } from "@/components/cenas/CenaAvaria";
import { EcraConta } from "@/components/ecras/EcraConta";
import { Etapas } from "@/components/formularios/Etapas";
import { FormularioRegisto } from "@/components/formularios/FormularioRegisto";
import { LigacaoInicio } from "@/components/menu/LigacaoInicio";
import { buttonVariants } from "@/components/ui/button";
import { useRecuperacao } from "@/hooks/useRecuperacao";
import { CAMINHO_PEDIDO, montarEtapasRecuperacao } from "@/lib/recuperacao";

const TEXTOS = {
  conta: { titulo: "Que conta quer recuperar?", texto: "Responda com aquilo de que se lembra. Vamos comparar com os dados da conta.", voltar: "/recuperar", botao: "Continuar" },
  caso: { titulo: "O que aconteceu?", texto: "Uma pessoa vai ler o seu pedido antes de decidir.", voltar: CAMINHO_PEDIDO, botao: "Enviar pedido" },
};

function Ecra() {
  const { passo, enviado, emailNovo, ...formulario } = useRecuperacao();
  if (enviado) return (
    <EcraConta fixo icone={<MailCheck />} titulo="Pedido enviado" etapas={<Etapas compacta etapas={montarEtapasRecuperacao("enviado")} />} cena={<CenaAvaria chamado />}
      texto={<>Vamos comparar as suas respostas com os dados da conta. A resposta vai para <strong className="font-semibold wrap-anywhere text-foreground">{emailNovo}</strong>.</>}>
      <p className="mt-4 text-muted-foreground">Nunca lhe pediremos um código nem dados de pagamento.</p>
      <LigacaoInicio className={cn(buttonVariants(), "mt-7 h-13 w-full text-lg")}>Voltar ao início</LigacaoInicio>
    </EcraConta>
  );
  const { botao, ...textos } = TEXTOS[passo];
  return (
    <EcraConta {...textos} fixo etapas={<Etapas compacta etapas={montarEtapasRecuperacao(passo)} />} cena={<CenaAvaria />}>
      <FormularioRegisto key={passo} {...formulario} botao={botao} textoTermos="Confirmo que esta conta é minha e que as respostas são verdadeiras." />
    </EcraConta>
  );
}

/** O passo vem do endereço, que só se conhece no browser. */
export function PedirConta() {
  return <Suspense><Ecra /></Suspense>;
}
