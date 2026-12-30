import { enviar } from "@/lib/http";
import type { LeituraAnuncio } from "@/types/anuncioColado.types";

/** O servidor não abre a página do anúncio. O texto serve para ler os dados do carro e não fica guardado. */
export const lerAnuncio = (pedido: { link: string; texto: string }) => enviar<LeituraAnuncio>("/anuncios/ler", pedido);
