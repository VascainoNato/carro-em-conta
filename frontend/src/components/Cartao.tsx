import type { ReactNode } from "react";

export function Cartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="cartao min-w-0">
      <h2 className="mb-2 text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}
