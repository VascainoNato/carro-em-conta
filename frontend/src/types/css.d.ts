import "react";

declare module "react" {
  /** Deixa passar variáveis de CSS em "style". */
  interface CSSProperties { [variavel: `--${string}`]: string | number | undefined }
}
