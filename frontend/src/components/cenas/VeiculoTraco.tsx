export type Veiculo = "carro" | "mota" | "carrinha" | "camiao" | "autocarro";

/** Todos virados para a direita, com as rodas assentes no fundo do desenho. */
const VEICULOS: Record<Veiculo, { largura: number; traco: string; rodas: [x: number, raio: number][] }> = {
  carro: { largura: 240, rodas: [[55, 19], [188, 19]], traco: "M34 72H15q-6 0-6-10C7 50 9 42 17 38l17-3C44 19 57 9 80 8h42c21 1 35 12 49 27l35 6c17 3 25 9 26 20v5q0 6-6 6h-16M76 72h91M47 35c7-11 17-18 34-19h20v19zM108 16h14c14 1 24 8 35 19h-49zM104 42v26M88 43h9M144 43h9" },
  mota: { largura: 170, rodas: [[31, 22], [137, 22]], traco: "M31 67 62 46h38l12-24M137 67 112 22l-13-5M112 22l12 5q5 7-4 9M62 46 45 33H22l8 9M58 34q18 3 24 1 6-13 20-11l8 5M100 46l-9 24H66l-8-20M66 60h26M50 72H24" },
  carrinha: { largura: 250, rodas: [[56, 19], [196, 19]], traco: "M35 72H14q-6 0-6-6V12q0-6 6-6h140c20 0 30 8 42 28l32 8q14 4 14 18v6q0 6-6 6h-19M77 72h98M152 16h6c12 0 20 6 29 19h-35zM142 6v66M100 6v66M106 40h9M8 50h16" },
  autocarro: { largura: 310, rodas: [[66, 18], [240, 18]], traco: "M46 72H14q-6 0-6-6V10q0-6 6-6h272c8 0 11 4 12 11l4 34v17q0 6-6 6h-36M86 72h134M8 50h294M20 14h36v24H20zM64 14h36v24H64zM108 14h36v24h-36zM152 14h36v24h-36zM196 14h30v52h-30zM211 14v52M236 14h46c4 0 6 2 7 6l3 18h-56z" },
  camiao: { largura: 330, rodas: [[46, 17], [88, 17], [280, 17]], traco: "M29 72H8V4h210v68H105M63 72h8M218 72h45M226 72V18h42c14 0 20 5 25 17l5 12q22 3 22 14v11h-23M240 27h26c9 0 12 3 16 12l3 8h-45zM240 55h9M8 60h210M50 4v56M92 4v56M134 4v56M176 4v56" },
};

/** Um veículo só a traço, para os fundos. A cor é a do texto. */
export function VeiculoTraco({ tipo, className = "" }: { tipo: Veiculo; className?: string }) {
  const v = VEICULOS[tipo];
  return (
    <svg aria-hidden viewBox={`0 0 ${v.largura} 92`} className={`block h-full w-auto ${className}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={v.traco} />
      {v.rodas.map(([x, r]) => <g key={x}><circle cx={x} cy={90 - r} r={r} /><circle cx={x} cy={90 - r} r={r * 0.42} /></g>)}
    </svg>
  );
}
