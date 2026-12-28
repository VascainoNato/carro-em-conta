import { CampoEscolha } from "@/components/campos/CampoEscolha";
import { CampoIntervalo } from "@/components/campos/CampoIntervalo";
import { CampoNumero } from "@/components/campos/CampoNumero";
import { CampoOpcoes } from "@/components/campos/CampoOpcoes";
import { CampoTexto } from "@/components/campos/CampoTexto";
import type { CampoEscolha as Escolha, CampoFormulario, CampoIntervalo as Intervalo, CampoOpcoes as Opcoes, CampoTexto as Texto } from "@/types/ecra.types";

/** Mostra cada campo com o componente certo. A grelha é de quem o usa. */
export function ListaCampos({ campos }: { campos: (Escolha | CampoFormulario | Intervalo | Opcoes | Texto)[] }) {
  return campos.map((c) => {
    if ("opcoes" in c) return <CampoEscolha key={c.id} campo={c} />;
    if ("botoes" in c) return <CampoOpcoes key={c.id} campo={c} />;
    if ("limites" in c) return <CampoIntervalo key={c.id} campo={c} />;
    return "mascara" in c ? <CampoNumero key={c.id} campo={c} /> : <CampoTexto key={c.id} campo={c} />;
  });
}
