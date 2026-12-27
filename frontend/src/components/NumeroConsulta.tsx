/** O que identifica a consulta, no ecrã, no PDF e a quem dá apoio. */
export const NumeroConsulta = ({ numero }: { numero: string }) => <p className="mt-1 text-muted-foreground">Consulta n.º <strong className="font-semibold whitespace-nowrap text-foreground select-all">{numero}</strong></p>;
