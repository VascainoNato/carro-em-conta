import { naMesmaJornada, noPainel, sentidoDe, temRodape } from "./sentido";

test("avança pela ordem do cabeçalho e dos passos, e volta ao contrário", () => {
  const caminho = ["/", "/painel", "/comprar", "/comprar/particular?marca=Mini", "/comprar/particular?passo=valores", "/comprar/particular?passo=resultado", "/comparar", "/entrar", "/entrar?passo=codigo", "/recuperar", "/criar-conta", "/criar-conta/particular", "/criar-conta/particular?passo=morada", "/criar-conta/particular?passo=codigo"];
  for (let i = 1; i < caminho.length; i++) {
    expect(sentidoDe(caminho[i - 1], caminho[i])).toBe("frente");
    expect(sentidoDe(caminho[i], caminho[i - 1])).toBe("tras");
  }
});

test("dentro de criar conta a página muda sem animação; para lá entrar ou de lá sair, não", () => {
  expect(naMesmaJornada("/criar-conta", "/criar-conta/particular") && naMesmaJornada("/recuperar", "/recuperar/conta")).toBe(true);
  expect([naMesmaJornada("/entrar", "/criar-conta"), naMesmaJornada("/criar-conta/particular", "/comprar"), naMesmaJornada("/", "/")]).toEqual([false, false, false]);
});
test("o rodapé só aparece na página inicial e nas consultas", () => {
  expect(["/", "/comprar", "/vender/particular", "/comparar", "/avancado"].every(temRodape)).toBe(true);
  expect(["/painel", "/entrar", "/criar-conta/particular", "/recuperar", "/termos", "/nao-existe"].some(temRodape)).toBe(false);
});
test("com sessão, as consultas abrem dentro do painel", () => {
  expect(["/painel", "/painel/consultas", "/comprar/particular", "/vender", "/comparar", "/avancado"].every(noPainel)).toBe(true);
  expect(["/", "/entrar", "/painel/conta", "/painel/conta/senha", "/termos", "/partilha/abc"].some(noPainel)).toBe(false);
});
