import { Carro } from "@/components/cenas/Carro";

const PASSOS = [
  { nome: "Consulte o veículo", texto: "Veja o preço de mercado do veículo que quer comprar ou vender." },
  { nome: "Peça propostas", texto: "No resultado, escolha a zona e autorize o envio aos stands." },
  { nome: "Fale com o stand", texto: "As propostas chegam aqui. Só fala com quem quiser." },
];

/** O caminho até à primeira proposta: uma estrada direita com três placas, e o carro parado antes da primeira. No telemóvel, a estrada desce. */
export function CaminhoPedido() {
  return (
    <div className="caminho-caixa"><div className="caminho">
      <span aria-hidden className="caminho-estrada" />
      <span aria-hidden className="caminho-carro"><Carro /></span>
      <ol className="contents">{PASSOS.map((p, i) => (
        <li key={p.nome} className="min-w-0">
          <div className="caminho-sinal"><p className="w-fit max-w-full rounded-lg bg-primary p-[3px] font-heading font-bold text-primary-foreground shadow-sm"><span className="flex items-center gap-2 rounded-[0.4rem] border-2 border-white px-3 py-1"><span aria-hidden className="text-sol tabular-nums">{i + 1}</span>{p.nome}</span></p></div>
          <p className="caminho-texto text-muted-foreground">{p.texto}</p>
        </li>
      ))}</ol>
    </div></div>
  );
}
