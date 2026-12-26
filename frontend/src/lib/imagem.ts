const LADO_MAXIMO = 2560;

/** Desenha a fotografia de novo. Fica mais leve e perde o que a câmara escreveu nela, como o sítio onde foi tirada. */
export async function refazerImagem(ficheiro: File): Promise<File> {
  const imagem = await createImageBitmap(ficheiro, { imageOrientation: "from-image" }).catch(() => null);
  const escala = imagem ? Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height)) : 1;
  const tela = document.createElement("canvas"), c = tela.getContext("2d");
  if (!imagem || !c) throw new Error("Não foi possível ler esta fotografia.");
  tela.width = Math.round(imagem.width * escala); tela.height = Math.round(imagem.height * escala);
  // O JPG não tem transparência: sem isto, o fundo ficava preto.
  c.fillStyle = "#fff"; c.fillRect(0, 0, tela.width, tela.height);
  c.drawImage(imagem, 0, 0, tela.width, tela.height);
  imagem.close();
  const nova = await new Promise<Blob | null>((r) => tela.toBlob(r, "image/jpeg", 0.85));
  if (!nova) throw new Error("Não foi possível ler esta fotografia.");
  return new File([nova], `${ficheiro.name.replace(/\.[^.]+$/, "") || "fotografia"}.jpg`, { type: "image/jpeg" });
}
