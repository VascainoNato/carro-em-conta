import { NextResponse, type NextRequest } from "next/server";

const DEV = process.env.NODE_ENV === "development";

/**
 * O navegador só corre scripts com o nonce deste pedido, e os ficheiros que eles próprios carregam.
 * Um script que alguém consiga pôr na página não o tem. O React só usa "eval" em desenvolvimento.
 */
const politica = (nonce: string) => [
  "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${DEV ? " 'unsafe-eval'" : ""}`, "script-src-attr 'none'", "style-src 'self' 'unsafe-inline'", "img-src 'self' blob: data:", "media-src 'self' blob:",
  "font-src 'self'", `connect-src 'self'${DEV ? " ws:" : ""}`, "worker-src 'self'", "object-src 'none'", "frame-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join("; ");

/** Cria um nonce em cada pedido. O Next lê-o do cabeçalho e põe-no nos seus scripts. */
export function proxy(pedido: NextRequest) {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64"), csp = politica(nonce);
  const headers = new Headers(pedido.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const resposta = NextResponse.next({ request: { headers } });
  resposta.headers.set("Content-Security-Policy", csp);
  return resposta;
}

/** A API põe a sua política, mais fechada, e os ficheiros do site não são páginas. */
export const config = { matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|icon.svg).*)"] };
