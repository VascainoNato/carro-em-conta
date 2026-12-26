import type { Metadata } from "next";
import { Suspense } from "react";
import { Abertura } from "@/components/Abertura";
import { fontes } from "./fontes";
import "./globals.css";
import { Moldura } from "./moldura";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "QuantoCusta | Compare antes de comprar ou vender carro",
  description: "A ferramenta que o ajuda a comprar e a vender carros usados em Portugal: compare com o mercado e veja se o preço é bom, normal ou caro.",
};

/** Corre antes de se ver a página: a entrada só aparece uma vez por visita. */
const JA_ENTROU = `try{if(sessionStorage.getItem("entrou"))document.documentElement.dataset.entrou="1";else sessionStorage.setItem("entrou","1")}catch{}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-PT" suppressHydrationWarning className={`${fontes} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <script dangerouslySetInnerHTML={{ __html: JA_ENTROU }} />
        <Abertura />
        <Providers>
          {/* A moldura lê o endereço, que nas páginas de um link partilhado só se conhece no pedido. */}
          <Suspense><Moldura>{children}</Moldura></Suspense>
        </Providers>
      </body>
    </html>
  );
}
