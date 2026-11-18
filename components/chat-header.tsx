"use client";

import { ArrowLeft, Users } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

// Header del pannello conversazione: back button (solo mobile, verso la
// lista /chat), avatar + nome e sottotitolo ("N agents" per il gruppo,
// "Direct chat" per le direct).
export function ChatHeader({
  type,
  agentName,
  agentEmoji,
  agentCount = 0,
}: {
  type: "group" | "direct";
  agentName?: string;
  agentEmoji?: string;
  agentCount?: number;
}) {
  const t = useTranslations();

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-2">
      <Button
        asChild
        variant="ghost"
        size="icon"
        className="md:hidden"
        aria-label={t("common.back")}
      >
        <Link href="/chat">
          <ArrowLeft />
        </Link>
      </Button>
      <Avatar className="size-9 border border-border">
        <AvatarFallback className="bg-transparent text-base">
          {type === "group" ? (
            <Users className="size-4 text-muted-foreground" />
          ) : (
            (agentEmoji ?? "❔")
          )}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold">
          {type === "group" ? t("chat.groupName") : (agentName ?? "?")}
        </span>
        <span className="text-xs text-muted-foreground">
          {type === "group"
            ? t("chat.groupSubtitle", { count: agentCount })
            : t("chat.directSubtitle")}
        </span>
      </div>
    </header>
  );
}
