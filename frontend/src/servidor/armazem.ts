import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Onde ficam os ficheiros gerados. Por enquanto é uma pasta neste computador.
 * Para passar para a S3, só muda este ficheiro: "ler", "guardar" e "apagar" ficam com os mesmos nomes.
 */
const PASTA = process.env.PASTA_FICHEIROS || path.join(/* turbopackIgnore: true */ process.cwd(), "ficheiros");

/** O nome nunca pode sair da pasta. */
function caminhoDe(nome: string) {
  if (!/^[a-z0-9-]+\.(pdf|json)$/.test(nome)) throw new Error("Nome de ficheiro inválido.");
  return path.join(/* turbopackIgnore: true */ PASTA, nome);
}

export async function ler(nome: string): Promise<Buffer | null> {
  try { return await readFile(caminhoDe(nome)); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

export const apagar = (nome: string) => rm(caminhoDe(nome), { force: true });

/** Escreve à parte e só depois dá o nome final, para ninguém ler um ficheiro a meio. */
export async function guardar(nome: string, dados: Buffer | string) {
  const destino = caminhoDe(nome), provisorio = `${destino}.${crypto.randomUUID()}.tmp`;
  await mkdir(/* turbopackIgnore: true */ PASTA, { recursive: true });
  await writeFile(provisorio, dados);
  await rename(provisorio, destino);
}
