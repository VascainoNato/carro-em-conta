import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ItemEstado, Situacao } from "@/types/health.types";

const VARIANTES: Record<Situacao, "secondary" | "destructive" | "outline"> = {
  ok: "secondary",
  falha: "destructive",
  "a-verificar": "outline",
};

interface Props { titulo: string; itens: ItemEstado[] }

export function ListaEstado({ titulo, itens }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{titulo}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {itens.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <span>{item.nome}</span>
              <Badge variant={VARIANTES[item.situacao]}>{item.texto}</Badge>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
