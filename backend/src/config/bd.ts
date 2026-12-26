import pg from 'pg';

export function criarPool(url: string) {
  const pool = new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 3000 });
  // Sem isto, uma ligação parada que caia deita o processo abaixo.
  pool.on('error', e => console.error('Ligação ao banco perdida:', e.message));
  return pool;
}
