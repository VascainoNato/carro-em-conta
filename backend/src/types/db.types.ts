/** O mínimo que os models precisam: serve tanto para o pg como para o PGlite dos testes. */
export interface Db { query(sql: string, params?: unknown[]): Promise<{ rows: any[] }> }
