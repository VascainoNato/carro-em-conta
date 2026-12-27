"use client";

import { useEffect, useRef, useState } from "react";

const MAXIMO = 5 * 60;
/** O MP4 toca em todos os navegadores. Os outros são para quem não o sabe gravar. */
const FORMATOS = [["audio/mp4;codecs=mp4a.40.2", "m4a"], ["audio/mp4", "m4a"], ["audio/webm;codecs=opus", "webm"], ["audio/ogg;codecs=opus", "ogg"]];
interface Gravacao { gravador: MediaRecorder; som: MediaStream; relogio: ReturnType<typeof setInterval>; guardar: boolean }

/** Grava a voz. Ao terminar entrega o ficheiro; ao cancelar, ou ao sair da página, deita-o fora. */
export function useGravador(entregar: (f: File) => void) {
  const atual = useRef<Gravacao | null>(null), pedido = useRef(0);
  const [segundos, setSegundos] = useState<number | null>(null), [erro, setErro] = useState<string | null>(null);
  const parar = (guardar: boolean) => {
    pedido.current++;
    const g = atual.current;
    if (!g) return;
    atual.current = null; g.guardar = guardar;
    clearInterval(g.relogio);
    if (g.gravador.state !== "inactive") g.gravador.stop();
    // Desliga o microfone: sem isto, o navegador continuava a mostrar que está a ouvir.
    g.som.getTracks().forEach((t) => t.stop());
  };
  useEffect(() => () => { parar(false); setSegundos(null); setErro(null); }, []);

  const comecar = async () => {
    setErro(null);
    const formato = typeof MediaRecorder === "undefined" ? undefined : FORMATOS.find(([mime]) => MediaRecorder.isTypeSupported(mime));
    if (!formato || !navigator.mediaDevices) return setErro("Este navegador não permite gravar áudio.");
    const este = ++pedido.current;
    const som = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    // Saiu da página enquanto o navegador perguntava pelo microfone.
    if (este !== pedido.current) return som?.getTracks().forEach((t) => t.stop());
    if (!som) return setErro("Não foi possível usar o microfone. Verifique se o navegador tem autorização.");
    const gravador = new MediaRecorder(som, { mimeType: formato[0], audioBitsPerSecond: 64_000 }), partes: Blob[] = [], inicio = Date.now();
    const g: Gravacao = { gravador, som, guardar: false, relogio: setInterval(() => {
      const s = Math.floor((Date.now() - inicio) / 1000);
      setSegundos(s);
      if (s >= MAXIMO) { parar(true); setSegundos(null); }
    }, 500) };
    gravador.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
    gravador.onstop = () => { if (g.guardar && partes.length) entregar(new File(partes, `audio.${formato[1]}`, { type: formato[0].split(";")[0] })); };
    atual.current = g;
    gravador.start();
    setSegundos(0);
  };
  return {
    aGravar: segundos !== null, erro, tempo: `${Math.floor((segundos ?? 0) / 60)}:${String((segundos ?? 0) % 60).padStart(2, "0")}`,
    comecar: () => { void comecar(); }, cancelar: () => { parar(false); setSegundos(null); }, terminar: () => { parar(true); setSegundos(null); },
  };
}
