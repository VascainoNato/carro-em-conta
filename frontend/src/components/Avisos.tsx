import { TriangleAlert } from "lucide-react";

export function Avisos({ mensagens }: { mensagens: string[] }) {
  return mensagens.map((m) => (
    <p key={m} className="flex items-start gap-2 text-sm">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span>{m}</span>
    </p>
  ));
}
