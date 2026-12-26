import type { Metadata } from "next";
import { AceitarConvite } from "./convite";

export const metadata: Metadata = { title: "Convite para uma loja | CarroEmConta", description: "Aceite o convite para entrar na equipa de uma loja.", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function PaginaConvite() {
  return <AceitarConvite />;
}
