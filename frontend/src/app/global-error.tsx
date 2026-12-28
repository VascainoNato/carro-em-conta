"use client";

import "./globals.css";
import { EcraErro } from "@/components/ecras/EcraErro";
import { fontes } from "./fontes";

/** O último recurso: falhou o que está à volta das páginas. Substitui o documento todo. */
export default function ErroGlobal({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt-PT" className={`${fontes} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <title>Ocorreu um erro | TabelAuto</title>
        <EcraErro tentar={retry} />
      </body>
    </html>
  );
}
