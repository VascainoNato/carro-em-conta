import type { SVGProps } from "react";
import { CORES_PAGINA } from "@/lib/cores";

type Props = SVGProps<SVGSVGElement>;

/** Os ícones do TabelAuto, a dois tons: o traço na cor do texto e um detalhe cheio, na cor da ferramenta ou da página (ver lib/cores.ts). Sem uma cor dada, usam o azul da marca. Nenhum mostra um tipo de veículo. */
function Icone({ children, ...svg }: Props) {
  return <svg aria-hidden viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...svg}>{children}</svg>;
}
/** A parte cheia, por baixo do traço. */
const Cheio = ({ d }: { d: string }) => <path d={d} stroke="none" style={{ fill: "var(--f-destaque, var(--detalhe-icone, currentColor))", fillOpacity: "var(--f-forca, 0.3)" }} />;

/** Comprar: a chave que se recebe. */
export const IconeComprar = (p: Props) => (
  <Icone {...p}>
    <g transform="rotate(45 12 12)">
      <Cheio d="M9.5 0h5A2.5 2.5 0 0 1 17 2.5v6a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 7 8.5v-6A2.5 2.5 0 0 1 9.5 0z" />
      <rect x="7" y="0" width="10" height="11" rx="2.5" /><circle cx="12" cy="4" r="1.1" fill="currentColor" stroke="none" />
      <path d="M10.5 11v10.5L12 23.5l1.5-2V11M13.5 15h2.5M13.5 18.5h2.5" />
    </g>
  </Icone>
);
/** Vender: a etiqueta com o preço. */
export const IconeVender = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M12.8 3H19a2 2 0 0 1 2 2v6.200a2 2 0 0 1-.6 1.400l-7.8 7.800a2 2 0 0 1-2.8 0l-6.2-6.200a2 2 0 0 1 0-2.800l7.8-7.800a2 2 0 0 1 1.4-.6z" />
    <path d="M12.8 3H19a2 2 0 0 1 2 2v6.200a2 2 0 0 1-.6 1.400l-7.8 7.800a2 2 0 0 1-2.8 0l-6.2-6.200a2 2 0 0 1 0-2.800l7.8-7.800a2 2 0 0 1 1.4-.6z" />
    <circle cx="17" cy="7" r="1" fill="currentColor" stroke="none" /><path d="M14 10.700a3.2 3.2 0 1 0 0 4.600M8 12.300h3.800M8 14.200h3.3" strokeWidth="1.5" />
  </Icone>
);
/** Comparar: duas fichas lado a lado, com valores diferentes. */
export const IconeComparar = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M15.5 3h4A2 2 0 0 1 21.5 5v14a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
    <rect x="2.5" y="3" width="8" height="18" rx="2" /><rect x="13.5" y="3" width="8" height="18" rx="2" />
    <path d="M6.5 17v-2.5M17.5 17V8" strokeWidth="2.5" />
  </Icone>
);
/** Calculadora: com o euro no visor. */
export const IconeCalculadora = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M7 5h10v5.500H7z" />
    <rect x="4" y="2.5" width="16" height="19" rx="2.5" /><path d="M7.5 5.500h9v5h-9z" strokeWidth="1.5" />
    <path d="M8 14h.01M12 14h.01M8 17.800h.01M12 17.800h.01" strokeWidth="2.25" /><path d="M16 14v3.8" strokeWidth="2.25" />
  </Icone>
);
/** Avaliar um anúncio: a página do anúncio e o elo do link. */
export const IconeAnuncio = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M4 3.5h16a1.500 1.500 0 0 1 1.500 1.500v3.500h-19V5A1.500 1.500 0 0 1 4 3.500z" />
    <path d="M10 20H4a1.500 1.500 0 0 1-1.500-1.500V5A1.500 1.500 0 0 1 4 3.500h16A1.500 1.500 0 0 1 21.500 5v6M2.500 8.500h19M6 12.500h5M6 16h3" />
    <path d="M15.500 19.500H15a2.500 2.500 0 0 1 0-5h.5M18.500 14.500h.5a2.500 2.500 0 0 1 0 5h-.5M15.500 17h3" />
  </Icone>
);
/** Consultas: a ficha guardada e a lupa. */
export const IconeConsultas = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M16 12a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" />
    <path d="M18 8.500V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M8 7.500h6M8 11.500h2.5" /><circle cx="16" cy="16" r="4" /><path d="m19 19 2.5 2.5" />
  </Icone>
);
/** Painel: o mostrador com o ponteiro. */
export const IconePainel = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M12 4a9 9 0 0 1 7.8 13.500L12 13z" />
    <path d="M4.2 17.500a9 9 0 1 1 15.6 0" /><path d="m12 13 4-4.5" /><circle cx="12" cy="13" r="1.5" fill="currentColor" stroke="none" /><path d="M6.5 13h.01M8.1 9.100h.01M12 7.500h.01M8.5 20h7" />
  </Icone>
);
/** Garagem: o telhado e o portão a meio. */
export const IconeGaragem = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M6.5 11h11v5h-11z" />
    <path d="M2.500 9.500 12 3l9.500 6.500V20a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1z" /><path d="M6.500 21V11h11v10M6.500 13.500h11M6.500 16h11" />
  </Icone>
);
/** Quadro: três colunas com cartões. */
export const IconeQuadro = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M10 3.500h4v13h-4z" />
    <rect x="3" y="3.5" width="4" height="17" rx="1.25" /><rect x="10" y="3.5" width="4" height="13" rx="1.25" /><rect x="17" y="3.5" width="4" height="9" rx="1.25" />
  </Icone>
);
/** Colaboradores: duas pessoas da mesma equipa. */
export const IconeEquipa = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M9 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM2.5 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1z" />
    <circle cx="9" cy="7.5" r="3.5" /><path d="M2.5 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1zM15.5 4.300a3.5 3.5 0 0 1 0 6.400M18 14.500a5 5 0 0 1 3.5 4.500v1" />
  </Icone>
);
/** Chat: o balão de quem fala e o de quem responde. */
export const IconeChat = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M4.5 3h9A2.5 2.5 0 0 1 16 5.500v5a2.5 2.5 0 0 1-2.5 2.500H7l-4.5 3.500v-11a2.5 2.5 0 0 1 2-2.500z" />
    <path d="M5 3h8.500A2.5 2.5 0 0 1 16 5.500v5a2.5 2.5 0 0 1-2.5 2.500H7l-4.5 3.500v-11A2.5 2.5 0 0 1 5 3zM6.5 6.800h5.500M6.5 9.500h3" />
    <path d="M19 8.500a2.5 2.5 0 0 1 2.5 2.500v10.500L17.5 18H12a2.5 2.5 0 0 1-2.4-1.8" />
  </Icone>
);
/** Stands: a montra com o toldo e a porta. */
export const IconeStand = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M3 4h18l1.5 5h-21z" />
    <path d="M3 4h18l1.5 5a2.600 2.600 0 0 1-5.200 0 2.600 2.600 0 0 1-5.300 0 2.600 2.600 0 0 1-5.300 0A2.600 2.600 0 0 1 1.500 9zM3.500 11.500V20h17v-8.500M14.500 20v-5h3.500v5M6 14.500h5.500v3H6z" />
  </Icone>
);
/** Mercado da zona: o sinal de localização com as colunas dos preços. */
export const IconeMercado = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M12 22s-8-6.500-8-12.500a8 8 0 0 1 16 0C20 15.500 12 22 12 22z" />
    <path d="M12 22s-8-6.500-8-12.500a8 8 0 0 1 16 0C20 15.500 12 22 12 22zM8.800 12.500V10M12 12.500V6.500M15.200 12.500V8.500" />
  </Icone>
);
/** Editar conta: o cartão da pessoa e a caneta, no amarelo do carro. */
export const IconeEditarConta = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M4.500 4h15a2 2 0 0 1 2 2v3.500h-3L11 17.500V19H4.500a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
    <path d="M21.5 8V6a2 2 0 0 0-2-2h-15a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H9" /><circle cx="8" cy="9.5" r="2" /><path d="M5 15a3 3 0 0 1 6 0M14 8.500h3.5" />
    <path d="M19.2 11.300a1.6 1.6 0 0 1 2.3 2.300L15.5 19.500l-3 .8.8-3z" fill={CORES_PAGINA.painel.destaque} />
  </Icone>
);
/** Lucro: a moeda e a seta a subir. */
export const IconeLucro = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M9.5 6.500a7 7 0 1 1 0 14 7 7 0 0 1 0-14z" />
    <circle cx="9.5" cy="13.5" r="7" /><path d="M12 11.300a3 3 0 1 0 0 4.400M6 12.800h3.600M6 14.500h3.200" strokeWidth="1.5" /><path d="M20 12V3M16.800 6 20 2.800 23.200 6" />
  </Icone>
);
/** Lucro previsto: a mesma moeda, ainda por ganhar, e o relógio. */
export const IconePrevisto = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M17.500 2a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9z" />
    <circle cx="9.5" cy="13.5" r="7" strokeDasharray="3 2.500" /><path d="M12 11.300a3 3 0 1 0 0 4.400M6 12.800h3.600M6 14.500h3.200" strokeWidth="1.5" /><circle cx="17.5" cy="6.5" r="4.5" /><path d="M17.500 4.500v2.200l1.500 1" strokeWidth="1.5" />
  </Icone>
);
/** Terminar sessão: a porta aberta e a seta para fora. */
export const IconeSair = (p: Props) => (
  <Icone {...p}>
    <Cheio d="M3.5 4.5 11 2.500v19l-7.5-2z" />
    <path d="M3.5 4.5 11 2.500v19l-7.5-2zM11 4.500h3a1.5 1.5 0 0 1 1.5 1.500v2M11 19.500h3a1.5 1.5 0 0 0 1.5-1.500v-2M15 12h6.500M18.5 9l3 3-3 3" /><circle cx="8.3" cy="12" r=".9" fill="currentColor" stroke="none" />
  </Icone>
);
