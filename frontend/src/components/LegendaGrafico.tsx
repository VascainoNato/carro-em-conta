export function LegendaGrafico({ titulo, legenda }: { titulo: string; legenda?: string }) {
  return (
    <figcaption>
      <span className="font-heading text-lg font-semibold">{titulo}</span>
      {legenda && <span className="block text-sm text-muted-foreground">{legenda}</span>}
    </figcaption>
  );
}
