import { lerModeloMini } from './mini.ts';

/** O que se pede à TheCarApi, só em Portugal. Cada 100 anúncios custam 1 pedido; o teste gratuito dá 500 por dia. */
export interface PesquisaApi {
  /** Sem espaços: dá o nome à fonte no banco. */
  nome: string;
  /** Como a API escreve. Qualquer outra grafia devolve zero. */
  brand: string;
  /** Um ou vários, separados por vírgulas. */
  model?: string;
  anoMin?: number;
  estimativa?: number;
  marca: string;
  lerModelo: (titulo: string, model: string | null, combustivel: string | null) => string | null;
}

const um = (nome: string, brand: string, model: string, marca: string, modelo: string): PesquisaApi => ({ nome, brand, model, marca, lerModelo: () => modelo });

/** Quantos anúncios se esperam antes da primeira recolha. Depois conta o total da última. */
const ESTIMATIVA = 2500;

/** "3 SERIES TOURING" -> "serie 3 touring", "A-CLASS" -> "classe a", "CLA-CLASS" -> "cla". null quando a API não diz o modelo: é lido do título. */
export function lerModeloApi(_titulo: string, model: string | null): string | null {
  const m = (model ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  return m.replace(/^(\d) series\b/, 'serie $1').replace(/^([a-z])-class\b/, 'classe $1').replace(/^([a-z]{3})-class\b/, '$1') || null;
}
/** Vários modelos, ou a marca inteira, numa só pesquisa. O nome de cada modelo vem da API. No máximo 5000 anúncios. */
const varios = (nome: string, brand: string, marca: string, estimativa: number, model?: string): PesquisaApi => ({ nome, brand, marca, estimativa, ...(model && { model }), lerModelo: lerModeloApi });

/** Como "varios", mas para carrinhas comerciais: "CADDY UTILITAIRE" -> "caddy van", "VITO FOURGON" -> "vito". */
const comerciais = (nome: string, brand: string, marca: string, estimativa: number, model?: string): PesquisaApi => ({
  ...varios(`${nome}_comerciais`, brand, marca, estimativa, model),
  lerModelo: (titulo, m) => lerModeloApi(titulo, m)?.replace(/ utilitaire$/, ' van').replace(/ fourgon$/, '') ?? null,
});

/** Por ordem de prioridade: se os pedidos do dia não chegarem, ficam para trás os últimos. */
export const pesquisasApi: PesquisaApi[] = [
  { nome: 'mini', brand: 'MINI', anoMin: 2006, marca: 'Mini', lerModelo: lerModeloMini },
  um('renault_clio', 'RENAULT', 'CLIO', 'Renault', 'clio'),
  um('volkswagen_golf', 'VOLKSWAGEN', 'GOLF', 'Volkswagen', 'golf'),
  um('peugeot_208', 'PEUGEOT', '208', 'Peugeot', '208'),
  um('renault_megane', 'RENAULT', 'MEGANE', 'Renault', 'megane'),
  um('opel_corsa', 'OPEL', 'CORSA', 'Opel', 'corsa'),
  um('seat_ibiza', 'SEAT', 'IBIZA', 'Seat', 'ibiza'),
  um('peugeot_308', 'PEUGEOT', '308', 'Peugeot', '308'),
  um('volkswagen_polo', 'VOLKSWAGEN', 'POLO', 'Volkswagen', 'polo'),
  um('citroen_c3', 'CITROEN', 'C3', 'Citroën', 'c3'),
  um('bmw_serie_3', 'BMW', '3 SERIES', 'BMW', 'serie 3'),
  um('bmw_serie_1', 'BMW', '1 SERIES', 'BMW', 'serie 1'),
  um('mercedes_classe_a', 'MERCEDES', 'A-CLASS', 'Mercedes-Benz', 'classe a'),

  // Marcas inteiras, das mais procuradas para as menos.
  varios('toyota', 'TOYOTA', 'Toyota', 4400), varios('dacia', 'DACIA', 'Dacia', 2400), varios('hyundai', 'HYUNDAI', 'Hyundai', 2850), varios('kia', 'KIA', 'Kia', 2750),
  varios('volvo', 'VOLVO', 'Volvo', 4350), varios('skoda', 'SKODA', 'Skoda', 1800), varios('honda', 'HONDA', 'Honda', 1300), varios('mazda', 'MAZDA', 'Mazda', 1150),
  varios('tesla', 'TESLA', 'Tesla', 2350), varios('cupra', 'CUPRA', 'Cupra', 850), varios('mg', 'MG', 'MG', 1050), varios('byd', 'BYD', 'BYD', 650),
  varios('suzuki', 'SUZUKI', 'Suzuki', 500), varios('lexus', 'LEXUS', 'Lexus', 300), varios('abarth', 'ABARTH', 'Abarth', 400),
  // Carrinhas comerciais e pickups. As da Toyota e da Mitsubishi já vêm com a marca inteira, e a Berlingo com os outros Citroën.
  comerciais('peugeot', 'PEUGEOT', 'Peugeot', 1050, 'PARTNER,PARTNER TEPEE,PARTNER COMBI,RIFTER,EXPERT,EXPERT TEPEE,TRAVELLER,BOXER,BIPPER,BIPPER TEPEE'),
  comerciais('ford', 'FORD', 'Ford', 1050, 'TRANSIT,TRANSIT CUSTOM,TRANSIT CONNECT,TRANSIT COURIER,TOURNEO,TOURNEO CUSTOM,TOURNEO CONNECT,TOURNEO COURIER,GRAND TOURNEO CONNECT,RANGER'),
  comerciais('renault', 'RENAULT', 'Renault', 950, 'KANGOO,KANGOO EXPRESS,KANGOO VAN,GRAND KANGOO,EXPRESS,EXPRESS VAN,TRAFIC,TRAFIC PASSENGER,TRAFIC CABINE,TRAFIC SPACECLASS,MASTER,ALASKAN'),
  comerciais('mercedes', 'MERCEDES', 'Mercedes-Benz', 700, 'SPRINTER,VITO,VITO TOURER,VITO MIXTO,VITO FOURGON,V-CLASS,VIANO,CITAN,ECITAN'),
  comerciais('fiat', 'FIAT', 'Fiat', 650, 'DUCATO,DOBLO,SCUDO,FIORINO,TALENTO,QUBO,ULYSSE,FULLBACK,STRADA'),
  comerciais('volkswagen', 'VOLKSWAGEN', 'Volkswagen', 500, 'TRANSPORTER,CADDY,CADDY UTILITAIRE,CADDY MAXI,CRAFTER,MULTIVAN,CARAVELLE,AMAROK'),
  comerciais('opel', 'OPEL', 'Opel', 500, 'COMBO,COMBO LIFE,COMBO CARGO,COMBO TOUR,VIVARO,VIVARO COMBI,VIVARO TOURER,MOVANO,MOVANO COMBI'),
  comerciais('citroen', 'CITROEN', 'Citroën', 400, 'BERLINGO VAN,BERLINGO MULTISPACE,JUMPY,JUMPER,SPACETOURER,NEMO,NEMO COMBI'),
  comerciais('nissan', 'NISSAN', 'Nissan', 300, 'NAVARA,PRIMASTAR,TOWNSTAR,INTERSTAR,NV200,E-NV200,NV250,NV300,NV400,CABSTAR'),
  comerciais('iveco', 'IVECO', 'Iveco', 150, 'DAILY,EDAILY'), comerciais('isuzu', 'ISUZU', 'Isuzu', 100, 'D-MAX'), comerciais('maxus', 'MAXUS', 'Maxus', 100),
  // Outros modelos das marcas maiores, que não cabem numa só pesquisa.
  varios('nissan', 'NISSAN', 'Nissan', 4500, 'QASHQAI,JUKE,MICRA,LEAF,X-TRAIL'),
  varios('ford', 'FORD', 'Ford', 4500, 'FIESTA,FOCUS,FOCUS SW,PUMA,KUGA'),
  varios('fiat', 'FIAT', 'Fiat', 4500, '500,500C,500X,500L,PANDA,TIPO,PUNTO'),
  varios('renault_captur', 'RENAULT', 'Renault', 1850, 'CAPTUR'),
  varios('peugeot_2008', 'PEUGEOT', 'Peugeot', 3850, '2008'),
  varios('volkswagen_suv', 'VOLKSWAGEN', 'Volkswagen', 1600, 'T-ROC,T-CROSS,TIGUAN,TAIGO'),
  varios('audi_pequenos', 'AUDI', 'Audi', 3300, 'A1,A1 SPORTBACK,A3,A3 SPORTBACK,A3 BERLINE,Q2'),
  varios('seat_outros', 'SEAT', 'Seat', 2850, 'LEON,LEON ST,ARONA,ATECA'),
  varios('mercedes_cla_gla_b', 'MERCEDES', 'Mercedes-Benz', 3000, 'CLA-CLASS,GLA-CLASS,B-CLASS'),
  varios('mercedes_classe_c', 'MERCEDES', 'Mercedes-Benz', 4500, 'C-CLASS'),
  varios('bmw_x', 'BMW', 'BMW', 2150, 'X1,X2,X3'),
  varios('peugeot_3008', 'PEUGEOT', 'Peugeot', 2700, '3008'),
  varios('opel_outros', 'OPEL', 'Opel', 3450, 'ASTRA,ASTRA SPORTS TOURER,MOKKA,CROSSLAND,GRANDLAND'),
  varios('volkswagen_outros', 'VOLKSWAGEN', 'Volkswagen', 2200, 'PASSAT,PASSAT SW,GOLF SW,ID.3,ID.4'),
  varios('bmw_5_e_touring', 'BMW', 'BMW', 3300, '5 SERIES,5 SERIES TOURING,3 SERIES TOURING'),
  varios('audi_grandes', 'AUDI', 'Audi', 3650, 'A4,A4 AVANT,A5,A5 SPORTBACK,A6,A6 AVANT,Q3,Q5'),
  varios('citroen_outros', 'CITROEN', 'Citroën', 3950, 'C4,C5 AIRCROSS,C3 AIRCROSS,BERLINGO'),
  varios('renault_outros', 'RENAULT', 'Renault', 4100, 'KADJAR,ARKANA,AUSTRAL,SCENIC,GRAND SCENIC,ZOE,TWINGO,MEGANE ESTATE'),
  varios('peugeot_outros', 'PEUGEOT', 'Peugeot', 4350, '5008,508,508 SW,308 SW'),
  varios('mercedes_classe_e', 'MERCEDES', 'Mercedes-Benz', 4500, 'E-CLASS'),
  varios('mercedes_suv', 'MERCEDES', 'Mercedes-Benz', 2250, 'GLC,GLC COUPE,GLE,EQA,EQB'),
  varios('bmw_outros', 'BMW', 'BMW', 2450, '2 SERIES,4 SERIES,X5,I3,I4,IX1,IX3'),
  varios('smart', 'SMART', 'Smart', 2050), varios('jeep', 'JEEP', 'Jeep', 1550), varios('alfa_romeo', 'ALFA ROMEO', 'Alfa Romeo', 1350), varios('mitsubishi', 'MITSUBISHI', 'Mitsubishi', 1800),
  varios('land_rover', 'LAND ROVER', 'Land Rover', 2400), varios('jaguar', 'JAGUAR', 'Jaguar', 1100), varios('porsche', 'PORSCHE', 'Porsche', 3200),
];

/** Quantos pedidos custa uma pesquisa, pelo total da última recolha ou pela estimativa. */
export const custoDe = (p: PesquisaApi, ultimoTotal?: number | null) => Math.ceil((ultimoTotal || p.estimativa || ESTIMATIVA) / 100);
