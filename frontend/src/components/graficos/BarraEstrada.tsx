import { Carro } from "@/components/cenas/Carro";

/** Uma barra em forma de estrada direita: a parte percorrida é o valor, e o carro para onde ela acaba. O espaço do carro fica de fora das contas, para as barras se poderem comparar. O número vai sempre ao lado, em texto. */
export const BarraEstrada = ({ largura, cor = "text-sol" }: { /** De 0 a 100. A zero não há nada para mostrar: fica só a estrada, sem carro. */ largura: number; /** A cor do percurso e do carro, como classe de texto. */ cor?: string }) => (
  <span aria-hidden className="relative mt-1.5 block h-7">
    <span className="absolute inset-x-0 bottom-0 flex h-3 items-center rounded-full bg-marinho px-2"><span className="h-0.5 w-full bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.55)_0_0.6rem,transparent_0.6rem_1.1rem)]" /></span>
    {largura > 0 && (
      <span className="absolute inset-y-0 right-12 left-0">
        <span data-percorrido className={`absolute bottom-0 left-0 h-3 min-w-3 rounded-full border-2 border-marinho bg-current ${cor}`} style={{ width: `${largura}%` }} />
        <span className="absolute bottom-1 w-11" style={{ left: `max(0.75rem, ${largura}%)` }}><Carro className={cor} /></span>
      </span>
    )}
  </span>
);
