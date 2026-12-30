import type { Metadata } from "next";
import { Suspense } from "react";
import { Chat } from "./chat";

export const metadata: Metadata = { title: "Chat | TabelAuto", description: "As suas conversas no TabelAuto." };

/** A conversa aberta vem do endereço, que só se conhece no browser. */
export default function PaginaChat() {
  return <Suspense><Chat /></Suspense>;
}
