import { CampoEscolha } from "@/components/CampoEscolha";
import { CampoNumero } from "@/components/CampoNumero";
import { CampoTexto } from "@/components/CampoTexto";
import type { CampoEscolha as Escolha, CampoFormulario, CampoTexto as Texto } from "@/types/ecra.types";

/** Mostra cada campo com o componente certo. A grelha é de quem o usa. */
export function ListaCampos({ campos }: { campos: (Escolha | CampoFormulario | Texto)[] }) {
  return campos.map((c) => {
    if ("opcoes" in c) return <CampoEscolha key={c.id} campo={c} />;
    return "mascara" in c ? <CampoNumero key={c.id} campo={c} /> : <CampoTexto key={c.id} campo={c} />;
  });
}
