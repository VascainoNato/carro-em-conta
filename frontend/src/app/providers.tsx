"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { criarCliente } from "@/hooks/useErro";

export function Providers({ children }: { children: ReactNode }) {
  const [cliente] = useState(criarCliente);
  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
}
