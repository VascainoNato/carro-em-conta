import { periodoDe } from "./usePeriodo";

test("o céu acompanha a hora", () => {
  expect([0, 5, 6, 7, 8, 13, 17, 18, 19, 20, 23].map(periodoDe)).toEqual(["noite", "noite", "crepusculo", "crepusculo", "dia", "dia", "dia", "crepusculo", "crepusculo", "noite", "noite"]);
});
