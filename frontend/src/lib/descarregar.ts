/** Entrega o ficheiro ao navegador, que o guarda na pasta das transferências. */
export function descarregar({ nome, ficheiro }: { nome: string; ficheiro: Blob }) {
  const url = URL.createObjectURL(ficheiro), a = document.createElement("a");
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
