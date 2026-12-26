/**
 * Para usar em "ref": tudo o que tiver a classe "entra" lá dentro aparece quando se chega a essa parte da página.
 * Só esconde o que está abaixo do ecrã, por isso sem JavaScript vê-se tudo.
 */
export function aparecer(el: HTMLElement | null) {
  if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const itens = [...el.querySelectorAll<HTMLElement>(".entra")].filter((x) => x.getBoundingClientRect().top > window.innerHeight);
  const vigia = new IntersectionObserver((vistos) => {
    // Os que chegam ao mesmo tempo entram um a seguir ao outro.
    vistos.filter((v) => v.isIntersecting).forEach(({ target }, i) => {
      const item = target as HTMLElement;
      item.style.setProperty("--n", String(i));
      item.dataset.entrada = "chegou";
      vigia.unobserve(item);
    });
  }, { rootMargin: "0px 0px -12% 0px" });
  itens.forEach((x) => { x.dataset.entrada = "espera"; vigia.observe(x); });
  return () => { vigia.disconnect(); itens.forEach((x) => delete x.dataset.entrada); };
}
