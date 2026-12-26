import { mantemMenu, mostrou, mudaDeEcra, viajar } from "./viagem";

test("só há viagem quando muda a página ou o passo", () => {
  mostrou({ caminho: "/comprar/particular", passo: "" });
  expect(["/comprar", "/comprar/particular?passo=valores", "/entrar"].map(mudaDeEcra)).toEqual([true, true, true]);
  expect(["/comprar/particular", "/comprar/particular?marca=Mini", "/comprar/particular#topo"].map(mudaDeEcra)).toEqual([false, false, false]);
});
test("num browser sem esta animação, muda logo", () => {
  const mudar = jest.fn();
  viajar("frente", "/entrar", mudar);
  expect(mudar).toHaveBeenCalledTimes(1);
});
test("só fica parado o menu lateral que está no ecrã antigo e no novo", () => {
  expect(mantemMenu("/painel")).toBe(false);
  document.body.innerHTML = '<aside id="menu-lateral"></aside>';
  expect(["/painel", "/painel/consultas", "/vender/particular", "/avancado"].every(mantemMenu)).toBe(true);
  expect(["/painel/conta", "/", "/termos"].some(mantemMenu)).toBe(false);
});
