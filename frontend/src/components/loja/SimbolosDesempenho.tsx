import { Carro } from "@/components/cenas/Carro";

/** Um anúncio com o carro, visto à lupa. */
export function SimboloConsultas() {
  return (
    <span aria-hidden className="relative block h-20 w-28">
      <svg viewBox="0 0 112 80" className="absolute inset-0 size-full">
        <rect x="2" y="4" width="84" height="70" rx="8" fill="#fff" stroke="#0f2747" strokeWidth="3" />
        <path d="M3.500 12a6.500 6.500 0 0 1 6.500-6.500h68a6.500 6.500 0 0 1 6.500 6.500v33h-81z" fill="#dbe7fb" /><path d="M3.500 43h81v5h-81z" className="fill-marinho" />
        <path d="M12 58h30M12 66h20" stroke="#8aa0bb" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <span className="absolute top-4 left-2.5 w-16"><Carro /></span>
      <svg viewBox="0 0 112 80" className="absolute inset-0 size-full">
        <path d="m91 66 11 10" className="stroke-marinho" strokeWidth="8" strokeLinecap="round" />
        <circle cx="77" cy="52" r="18" fill="#fff" fillOpacity=".35" stroke="#1a56c4" strokeWidth="5" /><path d="M67 50a11 11 0 0 1 8-8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}
/** O carro entregue, com a chave e o visto. */
export function SimboloNegocios() {
  return (
    <span aria-hidden className="relative block h-20 w-28">
      <svg viewBox="0 0 112 80" className="absolute inset-0 size-full">
        <path d="M2 73h108" className="stroke-marinho" strokeWidth="6" strokeLinecap="round" /><path d="M8 73h98" className="stroke-sol" strokeWidth="1.500" strokeDasharray="9 7" />
        {/* A chave, com a argola e a etiqueta. */}
        <g fill="none" stroke="#1a56c4" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"><circle cx="16" cy="17" r="9" fill="#dbe7fb" /><path d="M26 17h27v8M43 17v6" /></g>
      </svg>
      <span className="absolute bottom-2 left-1 w-26"><Carro /></span>
      <svg viewBox="0 0 112 80" className="absolute inset-0 size-full"><circle cx="93" cy="18" r="15" fill="#0a7f1d" stroke="#fff" strokeWidth="3" /><path d="m86 18.500 5 5 9.500-10.500" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  );
}
