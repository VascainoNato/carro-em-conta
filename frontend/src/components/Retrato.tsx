import type { ReactNode } from "react";

/** Uma cor por pessoa (ver tomDe em lib/chat.ts). O fundo é claro e a letra passa no contraste. */
const FUNDOS = ["bg-[#dbe7ff] text-[#1a56c4]", "bg-[#d8f0ea] text-[#0b6a58]", "bg-[#fbe5d0] text-[#8f4300]", "bg-[#ece0fa] text-[#6a35a8]", "bg-[#d5edf5] text-[#0a5d78]"];
export const LETRAS = ["text-[#1a56c4]", "text-[#0b6a58]", "text-[#8f4300]", "text-[#6a35a8]", "text-[#0a5d78]"];

/** As iniciais de uma pessoa, ou o ícone de um grupo sobre o azul da marca. O ponto verde diz que está ligada. */
export const Retrato = ({ children, ligada, tom = null, pequeno }: { children: ReactNode; ligada?: boolean; tom?: number | null; pequeno?: boolean }) => (
  <span aria-hidden className={`relative flex shrink-0 items-center justify-center rounded-full font-semibold ${pequeno ? "size-8 text-xs" : "size-11"} ${tom === null ? "bg-marinho text-sol" : FUNDOS[tom]} [&_svg]:size-5`}>
    {children}
    {ligada && <span className="absolute right-0 bottom-0 size-3 rounded-full border-2 border-card bg-bom" />}
  </span>
);
