import { mkdir, open, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import type { Ficheiros } from '../types/chat.types.ts';

const ID = /^[0-9a-f-]{36}$/;

/** Numa pasta deste computador. Para passar para a S3, só muda este ficheiro. */
export function criarFicheiros(pasta: string): Ficheiros {
  const raiz = path.resolve(pasta);
  /** Só ids nossos: um nome escrito por alguém nunca chega ao disco. */
  function caminho(loja: string, id: string) {
    if (!ID.test(loja) || !ID.test(id)) throw new Error('Nome de ficheiro inválido.');
    return path.join(raiz, loja, id);
  }
  return {
    caminho,
    ler: (loja, id) => readFile(caminho(loja, id)),
    apagar: (loja, id) => rm(caminho(loja, id), { force: true }),
    apagarLoja: async loja => { if (ID.test(loja)) await rm(path.join(raiz, loja), { recursive: true, force: true }); },
    guardar: async (loja, id, dados, maximo) => {
      const destino = caminho(loja, id);
      await mkdir(path.dirname(destino), { recursive: true });
      const f = await open(destino, 'wx');
      let bytes = 0, completo = false;
      try {
        for await (const parte of dados) {
          if ((bytes += parte.length) > maximo) return null;
          await f.writeFile(parte);
        }
        completo = true;
        return bytes;
      } finally {
        await f.close();
        // Um envio cortado a meio não deixa restos.
        if (!completo) await rm(destino, { force: true });
      }
    },
  };
}
