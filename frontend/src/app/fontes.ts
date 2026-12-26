import { Archivo, Source_Sans_3 } from "next/font/google";

const titulo = Archivo({ variable: "--font-titulo", subsets: ["latin"] });
const texto = Source_Sans_3({ variable: "--font-texto", subsets: ["latin"] });

export const fontes = `${titulo.variable} ${texto.variable}`;
