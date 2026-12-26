import { somarDias } from '../config/datas.ts';

/** Mercado inventado, sempre igual para a mesma data. Nenhum valor vem de anúncios reais. */
export const INICIO = '2026-11-26';
export const SITES = ['standvirtual', 'piscapisca', 'olx'] as const;
export type Site = (typeof SITES)[number];
export interface CarroFicticio {
  id: string; site: Site; titulo: string; preco: number; ano: number; km: number; combustivel: string; caixa: string;
}
interface Carro extends CarroFicticio { justo: number }

// marca e modelo, preço em novo, peso no mercado, motores (versão, combustível)
const MODELOS: [string, number, number, [string, string][]][] = [
  ['Renault Clio', 21000, 9, [['1.0 TCe', 'Gasolina'], ['1.5 dCi', 'Diesel']]],
  ['Renault Mégane', 28000, 6, [['1.3 TCe', 'Gasolina'], ['1.5 dCi', 'Diesel']]],
  ['Renault Captur', 25000, 5, [['1.0 TCe', 'Gasolina'], ['1.5 dCi', 'Diesel']]],
  ['Peugeot 208', 22000, 7, [['1.2 PureTech', 'Gasolina'], ['1.5 BlueHDi', 'Diesel']]],
  ['Peugeot 2008', 27000, 6, [['1.2 PureTech', 'Gasolina'], ['1.5 BlueHDi', 'Diesel']]],
  ['Peugeot 308', 29000, 5, [['1.2 PureTech', 'Gasolina'], ['1.5 BlueHDi', 'Diesel']]],
  ['Citroën C3', 20000, 5, [['1.2 PureTech', 'Gasolina'], ['1.5 BlueHDi', 'Diesel']]],
  ['Volkswagen Golf', 32000, 6, [['1.0 TSI', 'Gasolina'], ['2.0 TDI', 'Diesel']]],
  ['Volkswagen Polo', 23000, 5, [['1.0 TSI', 'Gasolina'], ['1.6 TDI', 'Diesel']]],
  ['Mercedes-Benz Classe A', 39000, 6, [['1.3 T', 'Gasolina'], ['1.5 CDI', 'Diesel']]],
  ['BMW Série 1', 38000, 5, [['1.5 T', 'Gasolina'], ['2.0 D', 'Diesel']]],
  ['Seat Ibiza', 21000, 5, [['1.0 TSI', 'Gasolina'], ['1.6 TDI', 'Diesel']]],
  ['Opel Corsa', 20500, 5, [['1.2 T', 'Gasolina'], ['1.5 CDTI', 'Diesel']]],
  ['Toyota Yaris', 23000, 4, [['1.5 Hybrid', 'Híbrido'], ['1.0 VVT', 'Gasolina']]],
  ['Fiat 500', 18000, 4, [['1.0 Hybrid', 'Híbrido'], ['1.2 MPI', 'Gasolina']]],
  ['Dacia Sandero', 15500, 4, [['1.0 TCe', 'Gasolina'], ['1.0 TCe GPL', 'GPL']]],
  ['Nissan Qashqai', 33000, 4, [['1.3 DIG', 'Gasolina'], ['1.5 dCi', 'Diesel']]],
  ['Tesla Model 3', 44000, 2, [['Autonomia Longa', 'Elétrico']]],
];
const NIVEIS = ['Zen', 'Style', 'Business', 'Sport', 'Confort'];
const POR_SITE: Record<Site, number> = { standvirtual: 1500, piscapisca: 1200, olx: 1100 };

// Mais anúncios onde há mais gente. O null imita os poucos anúncios que não dizem o distrito.
const DISTRITOS = [...Array(8).fill('Lisboa'), ...Array(6).fill('Porto'), ...Array(3).fill('Setúbal'), ...Array(3).fill('Leiria'), 'Braga', 'Braga', 'Aveiro', 'Aveiro', 'Faro', 'Santarém', 'Coimbra', 'Viseu', 'Évora', 'Madeira', 'Açores', null] as (string | null)[];
/** Depende só do carro: é o mesmo todos os dias e nos dois sites. Não gasta números do gerador, para o resto do mercado não mudar. */
export const distritoFicticio = (c: { titulo: string; km: number }) => DISTRITOS[[...`${c.titulo}${c.km}`].reduce((s, l) => (s * 31 + l.charCodeAt(0)) >>> 0, 7) % DISTRITOS.length]!;

/** Gerador de números com semente: dá sempre a mesma sequência. */
function aleatorio(semente: number) {
  let s = semente;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Devolve o inventário de cada dia, de INICIO até à data pedida. */
export function* simularMercado(ate: string): Generator<{ data: string; carros: CarroFicticio[] }> {
  const r = aleatorio(20261225);
  const escolher = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
  const urna = MODELOS.flatMap(m => Array.from({ length: m[2] }, () => m));
  let n = 0;
  const id = () => `Q${(++n).toString(36).padStart(5, '0')}`;
  const criar = (site: Site): Carro[] => {
    const [nome, novo, , motores] = escolher(urna), [motor, combustivel] = escolher(motores);
    const ano = 2025 - Math.floor(r() * r() * 13), idade = 2026 - ano;
    const km = Math.max(500, Math.round(idade * (9000 + r() * 14000) / 100) * 100 + Math.floor(r() * 100));
    const justo = novo * 0.89 ** idade * (1 - (km - idade * 15000) / 900000);
    const preco = Math.round(justo * (0.88 + r() * 0.26) / 50) * 50;
    const base = { titulo: `${nome} ${motor} ${escolher(NIVEIS)}`, preco, ano, km, combustivel, caixa: r() < 0.3 || combustivel === 'Elétrico' ? 'Automática' : 'Manual', justo };
    const carro = { id: id(), site, ...base };
    // Uma parte dos carros aparece também no OLX, como acontece com os stands.
    return site !== 'olx' && r() < 0.12 ? [carro, { ...base, id: id(), site: 'olx' }] : [carro];
  };
  let carros: Carro[] = SITES.flatMap(s => Array.from({ length: POR_SITE[s] }, () => criar(s)).flat());
  for (let data = INICIO; data <= ate; data = somarDias(data, 1)) {
    if (data !== INICIO) {
      // Os mais caros demoram mais a sair e baixam mais vezes de preço.
      const antes = carros.length;
      carros = carros.filter(c => r() > 0.045 * (c.justo / c.preco) ** 4);
      for (const c of carros) if (r() < 0.018 * (c.preco / c.justo) ** 4) c.preco = Math.round(c.preco * (0.93 + r() * 0.04) / 50) * 50;
      while (carros.length < antes) carros.push(...criar(escolher(SITES)));
    }
    yield { data, carros: carros.map(({ id, site, titulo, preco, ano, km, combustivel, caixa }) => ({ id, site, titulo, preco, ano, km, combustivel, caixa })) };
  }
}
