import { FaixaEstrada } from "@/components/cenas/FaixaEstrada";

/** O fundo de todas as páginas: estradas com veículos a passar devagar. Fica preso ao ecrã enquanto o conteúdo desliza por cima, e só se vê onde a página não tem fundo seu. */
export function FundoEstradas() {
  return (
    <div aria-hidden className="fundo-estradas">
      <div>
        <FaixaEstrada veiculos={["carro", "autocarro"]} tempo={63} inicio={0.72} />
        <FaixaEstrada tras veiculos={["mota", "carrinha"]} tempo={56} inicio={0.35} />
        <FaixaEstrada veiculos={["camiao", "mota"]} tempo={58} inicio={0.55} />
        <FaixaEstrada tras veiculos={["autocarro", "carro"]} tempo={60} inicio={0.15} />
      </div>
    </div>
  );
}
