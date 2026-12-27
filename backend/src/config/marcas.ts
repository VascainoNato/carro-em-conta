export function limpar(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9.]+/g, ' ').trim();
}

/** Nomes que as pessoas escrevem de outra forma, já limpos. */
export const ALCUNHAS: Record<string, string> = { vw: 'Volkswagen', mercedes: 'Mercedes-Benz' };

const NOMES = ['Abarth', 'Alfa Romeo', 'Audi', 'BMW', 'BYD', 'Chevrolet', 'Citroën', 'Cupra', 'Dacia', 'DS', 'Fiat', 'Ford', 'Honda', 'Hyundai', 'Isuzu', 'Iveco', 'Jaguar', 'Jeep', 'Kia', 'Land Rover', 'Lexus', 'Maxus', 'Mazda', 'Mercedes-Benz', 'MG', 'Mini', 'Mitsubishi', 'Nissan', 'Opel', 'Peugeot', 'Porsche', 'Renault', 'Seat', 'Skoda', 'Smart', 'SsangYong', 'Subaru', 'Suzuki', 'Tesla', 'Toyota', 'Volkswagen', 'Volvo'];

/** Texto limpo -> nome oficial. */
export const MARCAS: Record<string, string> = { ...Object.fromEntries(NOMES.map(m => [limpar(m), m])), ...ALCUNHAS };
