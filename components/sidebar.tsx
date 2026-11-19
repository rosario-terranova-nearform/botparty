"use client";

import { Pin, Settings, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useConversations,
  type ConversationListItem,
} from "@/hooks/use-conversations";
import { apiFetch } from "@/lib/api-client";
import { formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

// Sidebar dell'app: header (nome + link impostazioni), gruppo pinnato in
// testa, poi le chat direct con avatar emoji, anteprima ultimo messaggio e
// timestamp relativo. La delete di una direct compare al passaggio del mouse.
export function Sidebar() {
  const t = useTranslations();
  const pathname = usePathname();
  const activeSegment = pathname.startsWith("/chat/")
    ? pathname.slice("/chat/".length)
    : undefined;
  const { conversations, isLoading, mutate } = useConversations(activeSegment);

  const group = conversations?.find((c) => c.type === "group");
  const directs = conversations?.filter((c) => c.type === "direct") ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
        <Link href="/chat/group" className="text-base font-semibold tracking-tight">
          {t("common.appName")}
        </Link>
        <Button
          asChild
          variant="ghost"
          size="icon"
          aria-label={t("common.settings")}
        >
          <Link href="/settings">
            <Settings />
          </Link>
        </Button>
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <nav className="flex flex-col gap-0.5 p-2">
          {group && (
            <ConversationItem
              conversation={group}
              href="/chat/group"
              active={activeSegment === "group" || activeSegment === group.id}
              pinned
            />
          )}

          {directs.length > 0 && <Separator className="my-2" />}

          {directs.map((direct) => (
            <DirectItem
              key={direct.id}
              conversation={direct}
              active={activeSegment === direct.id}
              onDeleted={mutate}
            />
          ))}

          {isLoading && <ConversationListSkeleton />}

          {!isLoading && directs.length === 0 && (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              {t("chat.noDirects")}
            </p>
          )}
        </nav>
      </ScrollArea>
    </div>
  );
}

// Scheletro della lista conversazioni durante il primo fetch: stessa
// geometria delle righe reali (avatar tondo + nome + anteprima).
function ConversationListSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-0.5">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-3 px-2 py-2">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/4" />
          </span>
        </div>
      ))}
    </div>
  );
}

function previewLine(conversation: ConversationListItem): string | undefined {
  const last = conversation.lastMessage;
  if (!last) return undefined;
  return last.authorName ? `${last.authorName}: ${last.content}` : last.content;
}

function ConversationItem({
  conversation,
  href,
  active,
  pinned = false,
}: {
  conversation: ConversationListItem;
  href: string;
  active: boolean;
  pinned?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations();
  const preview = previewLine(conversation);

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-sidebar-accent",
        active && "bg-sidebar-accent",
      )}
    >
      <Avatar className="size-10 border border-border bg-background">
        <AvatarFallback className="bg-transparent text-lg">
          {conversation.type === "group" ? (
            <Users className="size-5 text-muted-foreground" />
          ) : (
            (conversation.agent?.emoji ?? "❔")
          )}
        </AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium">
            {conversation.type === "group"
              ? t("chat.groupName")
              : (conversation.agent?.name ?? "?")}
          </span>
          {pinned && <Pin className="size-3 shrink-0 text-muted-foreground" />}
        </span>
        {preview && (
          <span className="truncate text-xs text-muted-foreground">
            {preview}
          </span>
        )}
      </span>
      {conversation.lastMessage && (
        <time className="shrink-0 text-[11px] text-muted-foreground">
          {formatRelativeTime(conversation.lastMessage.createdAt, locale)}
        </time>
      )}
    </Link>
  );
}

// Riga direct: come ConversationItem, più il bottone delete su hover con
// conferma. Se la chat eliminata era quella aperta, si torna al gruppo.
function DirectItem({
  conversation,
  active,
  onDeleted,
}: {
  conversation: ConversationListItem;
  active: boolean;
  onDeleted: () => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const agentName = conversation.agent?.name ?? "?";

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await apiFetch(`/api/conversations/${conversation.id}`, {
        method: "DELETE",
      });
      if (!res.ok) return;
      onDeleted();
      if (active) router.push("/chat/group");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="group/item relative">
      <ConversationItem
        conversation={conversation}
        href={`/chat/${conversation.id}`}
        active={active}
      />
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t("common.delete")}
            className="absolute top-1/2 right-2 -translate-y-1/2 opacity-0 transition-opacity focus-visible:opacity-100 group-hover/item:opacity-100"
          >
            <Trash2 className="text-destructive" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("chat.deleteDirectTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("chat.deleteDirectDescription", { name: agentName })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
            >
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
