import { destinoDe } from "./useViagem";

jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));

const atual = new URL("http://site.pt/comprar/particular") as unknown as Location;
function clique(html: string, teclas = {}) {
  document.body.innerHTML = html;
  return destinoDe({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: document.querySelector("i")!, ...teclas }, atual)?.pathname;
}

test("só conta uma ligação para dentro do site", () => {
  expect(clique('<a href="http://site.pt/entrar"><i></i></a>')).toBe("/entrar");
  expect(clique('<a href="http://outro.pt/entrar"><i></i></a>')).toBeUndefined();
  expect(clique("<i></i>")).toBeUndefined();
});
test("abrir noutro separador continua a funcionar", () => {
  expect(clique('<a href="http://site.pt/entrar"><i></i></a>', { metaKey: true })).toBeUndefined();
  expect(clique('<a target="_blank" href="http://site.pt/entrar"><i></i></a>')).toBeUndefined();
});
