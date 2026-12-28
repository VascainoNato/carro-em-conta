import type { Dias, Opcao } from "@/types/ecra.types";

export const PERIODOS: Opcao<Dias>[] = [{ valor: "7", rotulo: "Últimos 7 dias" }, { valor: "30", rotulo: "Últimos 30 dias" }, { valor: "90", rotulo: "Últimos 90 dias" }, { valor: "365", rotulo: "Último ano" }];
