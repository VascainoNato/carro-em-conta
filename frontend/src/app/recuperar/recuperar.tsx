"use client";

import { KeyRound, MailQuestionMark, MailX } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { CenaAvaria } from "@/components/CenaAvaria";
import { EcraConta } from "@/components/EcraConta";
import { buttonVariants } from "@/components/ui/button";
import { querReenvio, useTentativa } from "@/stores/acesso.store";
import { CAMINHO_PEDIDO } from "@/lib/recuperacao";

const CASOS = [
  { titulo: "Esqueci-me da palavra-passe", icone: <KeyRound />, pontos: ["Escreva o seu email em Entrar e carregue em \"Esqueci-me da palavra-passe\".", "Enviamos-lhe um código. Com ele, entra e escolhe outra."], botao: { href: "/entrar", texto: "Ir para Entrar", voltar: false } },
  { titulo: "O código não chegou", icone: <MailQuestionMark />, pontos: ["Espere um minuto e veja a pasta de spam.", "Confirme que escreveu o email com que criou a conta. Se não tiver conta, não enviamos código.", "O código vale 10 minutos. Depois disso, peça outro."], botao: { href: "/entrar", texto: "Pedir outro código", voltar: true } },
  { titulo: "Já não uso esse email", icone: <MailX />, pontos: ["Cada conta está ligada a um email, e só com ele se pode entrar.", "Se já não o consegue abrir, responda a algumas perguntas. Uma pessoa lê o pedido e responde para o email que usa agora."], botao: { href: CAMINHO_PEDIDO, texto: "Recuperar a conta", voltar: false } },
];

export function Recuperar() {
  // Com um código já pedido, volta-se ao ecrã dele: não é preciso começar de novo.
  const tentativa = useTentativa();
  return (
    <EcraConta titulo="Não consigo entrar" texto="Escolha o que lhe aconteceu." voltar="/entrar" fixo cena={<CenaAvaria />}>
      <div className="mt-7 flex flex-col gap-4">
        {CASOS.map((c) => (
          <section key={c.titulo} className="rounded-xl border p-4 sm:p-5">
            <h2 className="flex items-center gap-3 text-lg font-semibold">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary [&_svg]:size-5">{c.icone}</span>{c.titulo}
            </h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted-foreground marker:text-primary">{c.pontos.map((p) => <li key={p}>{p}</li>)}</ul>
            <Link href={c.botao.voltar && tentativa ? "/entrar?passo=codigo" : c.botao.href} onClick={c.botao.voltar ? querReenvio : undefined} data-voltar={c.botao.voltar ? "fixo" : undefined} className={cn(buttonVariants({ variant: "outline" }), "mt-4 h-12 w-full border-primary/50 bg-card text-primary hover:border-primary hover:bg-secondary hover:text-primary text-base")}>{c.botao.texto}</Link>
          </section>
        ))}
      </div>
    </EcraConta>
  );
}
