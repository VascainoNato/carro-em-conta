"use client";

import { Store, User } from "lucide-react";
import { CartaoCaminho } from "@/components/inicio/CartaoCaminho";
import { CenaRegisto } from "@/components/cenas/CenaRegisto";
import { ContaAberta } from "@/components/ecras/ContaAberta";
import { EcraConta } from "@/components/ecras/EcraConta";
import { Etapas } from "@/components/formularios/Etapas";
import { useConta } from "@/hooks/useConta";
import { caminhoRegisto, montarEtapasRegisto } from "@/lib/registo";

export function Perfis() {
  const { conta } = useConta();
  const cena = <CenaRegisto />;
  if (conta) return <EcraConta cena={cena} titulo="Já tem sessão iniciada" texto="Para criar outra conta, termine primeiro esta sessão." voltar="/"><ContaAberta /></EcraConta>;
  return (
    <EcraConta cena={cena} etapas={<Etapas compacta etapas={montarEtapasRegisto("perfil")} />} titulo="Criar conta" texto="Como vai usar o TabelAuto?" voltar="/entrar" fixo>
      <div className="mt-7 flex flex-col gap-4">
        <CartaoCaminho href={caminhoRegisto("particular")} icone={<User />} titulo="Sou particular" texto="Compro ou vendo o meu veículo." />
        <CartaoCaminho href={caminhoRegisto("lojista")} icone={<Store />} titulo="Sou profissional" texto="Tenho um stand e compro para revender." />
      </div>
    </EcraConta>
  );
}
