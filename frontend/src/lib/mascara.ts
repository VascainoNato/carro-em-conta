/** Cada campo de número tem uma máscara: diz como se escreve, quantos algarismos aceita e a unidade. */
export type Mascara = "ano" | "km" | "euros" | "percentagem" | "lucro" | "nif" | "codigoPostal";

const REGRAS: Record<Mascara, { algarismos: number; milhares: boolean; sufixo: string; /** Aceita duas casas decimais. */ decimais?: boolean; /** Um separador fixo a cada tantos algarismos. */ grupos?: { de: RegExp; separador: string } }> = {
  ano: { algarismos: 4, milhares: false, sufixo: "" },
  km: { algarismos: 7, milhares: true, sufixo: "km" },
  euros: { algarismos: 7, milhares: true, sufixo: "€", decimais: true },
  percentagem: { algarismos: 2, milhares: false, sufixo: "%" },
  lucro: { algarismos: 3, milhares: false, sufixo: "%", decimais: true },
  nif: { algarismos: 9, milhares: false, sufixo: "", grupos: { de: /(\d{3})(?=\d)/g, separador: " " } },
  codigoPostal: { algarismos: 7, milhares: false, sufixo: "", grupos: { de: /^(\d{4})(?=\d)/, separador: "-" } },
};
export const sufixoDe = (m: Mascara) => REGRAS[m].sufixo;
export const temDecimais = (m: Mascara) => REGRAS[m].decimais === true;

export const separarMilhares = (algarismos: string) => algarismos.replace(/\B(?=(\d{3})+$)/g, ".");

/** Um ponto no lugar dos cêntimos vale como vírgula: "6500.5" colado, ou "6.500." escrito no teclado numérico. */
const lerPonto = (t: string) => (/^\d{4,}\.\d{1,2}$/.test(t) || /^\d{1,3}(\.\d{3})+\.$/.test(t) ? t.replace(/\.(?=\d*$)/, ",") : t);

/** "205000" -> "205.000". Nos euros aceita cêntimos: "6500,5" -> "6.500,5". */
export function aplicarMascara(texto: string, mascara: Mascara): string {
  const { algarismos, milhares, grupos, decimais } = REGRAS[mascara];
  // Sem milhares, um ponto só pode ser a vírgula: "12.5" -> "12,5".
  const [parte, ...resto] = decimais ? (milhares ? lerPonto(texto.trim()) : texto.replace(/\./g, ",")).split(",") : [texto];
  const limpo = parte.replace(/\D/g, "");
  const inteiro = (milhares ? limpo.replace(/^0+(?=\d)/, "") : limpo).slice(0, algarismos);
  if (grupos) return inteiro.replace(grupos.de, `$1${grupos.separador}`);
  const escrito = milhares ? separarMilhares(inteiro) : inteiro;
  return resto.length ? `${escrito || "0"},${resto.join("").replace(/\D/g, "").slice(0, 2)}` : escrito;
}

/** Ao sair do campo, os euros ficam sempre com dois cêntimos: "6.500" -> "6.500,00". */
export function completar(texto: string, mascara: Mascara): string {
  if (mascara !== "euros" || !texto) return texto;
  const [inteiro, centimos = ""] = texto.split(",");
  return `${inteiro},${centimos.padEnd(2, "0")}`;
}

/** Um número já guardado, como ficaria escrito no campo. Sem valor, o campo fica vazio. */
export const escreverEuros = (n: number | null) => (n ? completar(aplicarMascara(String(n).replace(".", ","), "euros"), "euros") : "");

/** Uma percentagem já guardada, como ficaria escrita no campo. Zero também é um valor. */
export const escreverPercentagem = (n: number) => aplicarMascara(String(n), "lucro");

/** Onde pôr o cursor depois de a máscara mexer nos separadores: com os mesmos algarismos à direita. */
export function posicaoCursor(antes: string, cursor: number, depois: string): number {
  let faltam = antes.slice(cursor).replace(/[^\d,]/g, "").length;
  let i = depois.length;
  while (faltam > 0 && i > 0) if (/[\d,]/.test(depois[--i])) faltam--;
  return i < depois.length && /[^\d,]/.test(depois[i - 1] ?? "0") ? i - 1 : i;
}
