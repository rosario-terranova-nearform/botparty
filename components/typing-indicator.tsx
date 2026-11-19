"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

// "X sta scrivendo..." con dots animati, allineato a sinistra come le bolle
// degli agenti. Mostrato durante delay+typing di ogni agente in coda; cede
// il posto alla bolla di streaming al primo chunk.
export function TypingIndicator({ name }: { name: string }) {
  const t = useTranslations();

  return (
    <div role="status" className="flex items-center gap-2">
      <span className="flex items-center gap-1 rounded-2xl rounded-tl-sm bg-muted px-3 py-2.5">
        <Dot className="[animation-delay:0ms]" />
        <Dot className="[animation-delay:150ms]" />
        <Dot className="[animation-delay:300ms]" />
      </span>
      <span className="text-xs text-muted-foreground">
        {t("chat.typing", { name })}
      </span>
    </div>
  );
}

function Dot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-1.5 animate-bounce rounded-full bg-muted-foreground/70",
        className,
      )}
    />
  );
}
