"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { config } from "zod";
import { criarCliente } from "@/hooks/useErro";

// O zod experimenta "new Function" para ser mais rápido. A política do site recusa-o (ver proxy.ts): assim nem tenta.
config({ jitless: true });

export function Providers({ children }: { children: ReactNode }) {
  const [cliente] = useState(criarCliente);
  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
}
