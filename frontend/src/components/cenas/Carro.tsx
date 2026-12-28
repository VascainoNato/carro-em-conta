import { Roda } from "@/components/cenas/Roda";

/** O carro do site, visto de lado. A cor é a do texto; "rodas" é a animação das rodas. Avariado, tem o capô aberto e os piscas ligados. */
export function Carro({ className = "text-sol", rodas, avariado }: { className?: string; rodas?: string; avariado?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 240 90" className={`block w-full ${avariado ? "overflow-visible" : ""} ${className}`}>
      <path fill="currentColor" d="M9 62C7 50 9 42 17 38l17-3C44 19 57 9 80 8h42c21 1 35 12 49 27l35 6c17 3 25 9 26 20v6q0 5-6 5H15q-6 0-6-10z" />
      <path fill="#0a1c38" d="M47 35c7-11 17-18 34-19h20v19zM108 16h14c14 1 24 8 35 19h-49z" />
      <path fill="none" stroke="#0f2747" strokeOpacity=".35" strokeWidth="1.5" d="M104 16v52M30 48h180" />
      <path fill="#0f2747" fillOpacity=".5" d="M88 42h10v2.5H88zM144 42h10v2.5h-10z" />
      {avariado && (
        <>
          <path className="motor" fill="#0a1322" d="M171 42l36 6c11 2 18 6 22 11l-4 1h-50z" />
          <path className="motor" fill="#5b6d88" d="M180 50h14v7h-14zM199 52h12v6h-12z" />
          <path className="vareta" stroke="#c6d3e6" strokeWidth="1.8" d="M204 52 196 21" />
          <path className="capo" fill="currentColor" stroke="#0f2747" strokeOpacity=".45" strokeWidth="1.5" d="M170 40l37 6c12 2 20 6 24 12l-4 2c-5-5-12-8-22-9l-35-6z" />
        </>
      )}
      <path className="farol" fill="#fff" d="M214 45c8 1 13 4 15 9h-13z" />
      <path className="fill-mau" d="M11 44h7v10h-9z" />
      {avariado && <g className="piscas" fill="#ffa31a"><rect x="10" y="54" width="8" height="7" rx="1.5" /><rect x="223" y="55" width="9" height="7" rx="2" /><rect x="160" y="50" width="7" height="4" rx="1.5" /></g>}
      <circle cx="55" cy="70" r="21" className="fill-marinho" /><circle cx="188" cy="70" r="21" className="fill-marinho" />
      <Roda x="37" y="52" width="36" height="36" className={rodas} /><Roda x="170" y="52" width="36" height="36" className={rodas} />
    </svg>
  );
}
