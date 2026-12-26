/** O ponto no mostrador: 0 graus é em cima, negativo para a esquerda. */
const ponto = (graus: number, raio: number) => { const a = (graus * Math.PI) / 180; return `${(160 + raio * Math.sin(a)).toFixed(1)} ${(160 - raio * Math.cos(a)).toFixed(1)}`; };
const TRACOS = Array.from({ length: 31 }, (_, i) => -90 + i * 6);
const CORES = ["#c6d3e6", "#3f7be8", "var(--sol)"];

/** O mostrador do carro, com um terço para cada plano. O ponteiro vai ao que se está a ver e, no maior, fica a tremer (ver "ponteiro" em globals.css). */
export function Velocimetro({ medidas, unidade, atual }: { medidas: string[]; unidade: string; atual: number }) {
  return (
    <svg aria-hidden viewBox="0 0 320 244" className="velocimetro block w-full" data-fundo={atual === CORES.length - 1 || undefined}>
      <path d="M8 160a152 152 0 0 1 304 0v58a20 20 0 0 1-20 20H28a20 20 0 0 1-20-20z" fill="#0a1c38" stroke="#5b6d88" strokeWidth="3" />
      {CORES.map((cor, i) => <path key={cor} className="velocimetro-zona" data-aceso={i <= atual || undefined} d={`M${ponto(-88.5 + i * 60, 134)}A134 134 0 0 1 ${ponto(-31.5 + i * 60, 134)}`} fill="none" stroke={cor} strokeWidth="13" />)}
      {TRACOS.map((g, i) => <path key={g} d={`M${ponto(g, 124)}L${ponto(g, i % 5 ? 118 : 112)}`} stroke="#fff" strokeOpacity={i % 5 ? 0.45 : 0.9} strokeWidth={i % 5 ? 1.5 : 2.5} />)}
      <g className="ponteiro-varre"><g className="ponteiro" style={{ "--graus": `${-60 + atual * 60}deg` }}><path className="ponteiro-treme fill-mau" d="M155 164 158.5 46h3L165 164z" /></g></g>
      <circle cx="160" cy="160" r="13" fill="#e3e9f2" /><circle cx="160" cy="160" r="6" className="fill-marinho" />
      {/* O visor diz quantas consultas tem o plano. */}
      <text key={atual} x="160" y="207" textAnchor="middle" className="plano-preco fill-sol font-heading text-[30px] font-bold tabular-nums">{medidas[atual]}</text>
      <text x="160" y="226" textAnchor="middle" fill="var(--marinho-texto)" className="text-[14px] font-medium">{unidade}</text>
    </svg>
  );
}
