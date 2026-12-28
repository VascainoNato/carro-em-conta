import { Mostrador } from "@/components/graficos/Mostrador";

/** O mostrador do carro, com um terço para cada plano. O ponteiro vai ao que se está a ver e, no maior, fica a tremer. */
export function Velocimetro({ medidas, unidade, atual }: { medidas: string[]; unidade: string; atual: number }) {
  return (
    <Mostrador graus={-60 + atual * 60} acesas={atual + 1} fundo={atual === 2}>
      {/* O visor diz quantas consultas tem o plano. */}
      <text key={atual} x="160" y="207" textAnchor="middle" className="plano-preco fill-sol font-heading text-[30px] font-bold tabular-nums">{medidas[atual]}</text>
      <text x="160" y="226" textAnchor="middle" fill="var(--marinho-texto)" className="text-[14px] font-medium">{unidade}</text>
    </Mostrador>
  );
}
