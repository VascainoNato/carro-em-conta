/** Janelas acesas: x, y. */
const JANELAS = [[52, 168], [66, 182], [52, 196], [112, 146], [126, 160], [112, 188], [152, 152], [186, 178], [200, 192], [166, 206], [566, 178], [606, 158], [620, 172], [606, 200], [650, 196], [676, 184], [690, 170], [738, 150], [752, 178], [738, 192]];

/** A cidade, com a ponte e as colinas, atrás da garagem. As cores mudam com a altura do dia (ver "patio" em globals.css). */
export function Cidade({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 90 800 170" preserveAspectRatio="xMidYMax slice" className={className}>
      <path className="patio-colina" d="M0 190c70-44 130-50 210-28s130 6 210-14 150-20 220-2 110 14 160-4v118H0z" />
      <g fill="none" className="patio-ponte" strokeWidth="3">
        <path strokeWidth="6" d="M300 224V112M520 224V112" />
        <path d="M200 206c50-6 80-44 100-92 40 84 180 84 220 0 20 48 50 86 100 92" />
        <path strokeWidth="5" d="M180 208h460" />
      </g>
      <path className="patio-predio" d="M0 260v-84h36v-22h44v34h20v-56h44v12h26v32h4v-10h40v30h40v64zM546 260v-94h46v-22h50v40h26v-26h40v24h20v-46h40v30h32v94z" />
      <g className="patio-janela">{JANELAS.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="6" height="7" rx="1" />)}</g>
    </svg>
  );
}
