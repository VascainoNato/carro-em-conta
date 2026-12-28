import { Popover } from "@base-ui/react/popover";
import { Smile } from "lucide-react";

const GRUPOS = [
  { nome: "Caras", emojis: "😀 😃 😄 😁 😅 😂 🤣 😊 🙂 😉 😍 😘 😎 🤩 🤔 🤨 😐 🙄 😴 😌 😢 😭 😤 😡 😱 😳 🥳 😇 🤝 🫡" },
  { nome: "Gestos", emojis: "👍 👎 👌 ✌️ 🤞 👏 🙌 🙏 💪 👋 👉 👈 👆 👇 ✋ 🤙" },
  { nome: "Trabalho", emojis: "🚗 🚙 🏎️ 🚐 🛻 🏍️ 🔧 🔑 ⛽ 🛞 📷 📄 📎 📞 📍 📅 ⏰ 💶 💰 📈 📉 🏷️ 🤑 🧾" },
  { nome: "Sinais", emojis: "❤️ 🔥 ⭐ ✅ ❌ ⚠️ ❗ ❓ 💯 🎉 👀 💡 🟢 🟡 🔴 ➡️" },
].map((g) => ({ ...g, emojis: g.emojis.split(" ") }));

/** Uma lista nossa, para não carregar uma biblioteca inteira. O telemóvel tem também os do teclado. */
export function EscolhaEmoji({ escolher }: { escolher: (e: string) => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger aria-label="Emojis" className="foco flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><Smile aria-hidden className="size-5" /></Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={8} collisionPadding={12} className="z-30 outline-none">
          <Popover.Popup aria-label="Escolher emoji" className="max-h-[min(20rem,var(--available-height))] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-xl border bg-popover p-3 shadow-lg transition duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none">
            {GRUPOS.map((g) => (
              <div key={g.nome} role="group" aria-label={g.nome}>
                <p aria-hidden className="px-1 pt-1 text-sm font-medium text-muted-foreground">{g.nome}</p>
                <div className="grid grid-cols-6 sm:grid-cols-7">{g.emojis.map((e) => <button key={e} type="button" onClick={() => escolher(e)} className="foco flex size-11 items-center justify-center rounded-lg text-2xl hover:bg-muted">{e}</button>)}</div>
              </div>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
