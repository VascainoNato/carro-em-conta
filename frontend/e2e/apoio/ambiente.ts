import { tmpdir } from "node:os";
import path from "node:path";

/** Portas só dos testes: os servidores de desenvolvimento (3100 e 3333) continuam ligados ao lado. */
export const SITE = "http://localhost:3101";
export const API = "http://127.0.0.1:3444";
export const CORREIO = "http://localhost:8025";
/** Fora do projeto: a limpeza dos ficheiros nunca chega aos links partilhados de verdade. */
export const PASTA = path.join(tmpdir(), "tabelauto-e2e");
/** Quem recebe os ficheiros do stock: RECUPERACAO_PARA em backend/.env.qa. Só existe no Mailpit. */
export const EQUIPA = "equipa@tabelauto.local";
