import { CampoEscolha } from "@/components/CampoEscolha";
import { CampoNumero } from "@/components/CampoNumero";
import { CampoSenha } from "@/components/CampoSenha";
import { CampoTexto } from "@/components/CampoTexto";
import type { CampoEscolha as Escolha, CampoFormulario, CampoTexto as Texto } from "@/types/ecra.types";

/** Mostra cada campo com o componente certo. A grelha é de quem o usa. */
export function ListaCampos({ campos }: { campos: (Escolha | CampoFormulario | Texto)[] }) {
  return campos.map((c) => {
    if ("opcoes" in c) return <CampoEscolha key={c.id} campo={c} />;
    if ("mascara" in c) return <CampoNumero key={c.id} campo={c} />;
    return c.tipo === "password" ? <CampoSenha key={c.id} campo={c} /> : <CampoTexto key={c.id} campo={c} />;
  });
}
