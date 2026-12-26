export function TituloPagina({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="border-b bg-card">
      <div className="contentor py-8 md:py-10">
        <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">{titulo}</h1>
        <p className="mt-2 max-w-prose text-lg text-muted-foreground">{texto}</p>
      </div>
    </div>
  );
}
