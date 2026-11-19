"use client";

import { MessagesSquare } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { AgentInfo } from "@/hooks/use-agents";
import type { ChatMessage } from "@/hooks/use-messages";
import { useSettings } from "@/hooks/use-settings";
import { dayKey, formatDayLabel } from "@/lib/format";
import { findMentions } from "@/lib/orchestrator/mentions";
import { cn } from "@/lib/utils";

// Dati minimi per disegnare la bolla di un agente (risolti dalla lista
// agenti o dal join del messaggio).
export type AgentDisplay = {
  name: string;
  emoji: string;
  color: string;
};

// Quanti pixel dal fondo contano come "l'utente è in fondo": finché è vero,
// la lista resta ancorata in basso quando arrivano contenuti nuovi.
const NEAR_BOTTOM_THRESHOLD_PX = 80;

// Lista messaggi con scroll ancorato in basso (solo se l'utente è già in
// fondo, come nelle chat reali), separatori data e bolle per tipo autore.
// `footer` viene renderizzato dopo l'ultimo messaggio (bolla di streaming,
// typing indicator) e segue lo stesso ancoraggio.
export function MessageList({
  messages,
  isLoading,
  conversationType,
  agentsById,
  emptyHint,
  footer,
}: {
  messages: ChatMessage[] | undefined;
  isLoading: boolean;
  conversationType: "group" | "direct";
  agentsById: Map<string, AgentInfo>;
  emptyHint: string;
  footer?: ReactNode;
}) {
  const t = useTranslations();
  const locale = useLocale();
  // Handle utente corrente (da /api/settings): guida highlight e chip delle
  // menzioni "@handle".
  const { settings } = useSettings();
  const userName = settings.userHandle.replace(/^@+/, "");

  const containerRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const anchoredOnceRef = useRef(false);

  // Nomi riconoscibili come menzione: tutti gli agenti + l'handle utente.
  const mentionNames = useMemo(() => {
    const names = [...agentsById.values()].map((agent) => agent.name);
    if (!names.some((n) => n.toLowerCase() === userName.toLowerCase())) {
      names.push(userName);
    }
    return names;
  }, [agentsById, userName]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    nearBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight <
      NEAR_BOTTOM_THRESHOLD_PX;
  };

  // Ancoraggio in basso. Senza deps: gira a ogni render (messaggi, chunk di
  // streaming, typing) e scrolla solo se l'utente è già vicino al fondo.
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (!anchoredOnceRef.current) {
      // Primo paint con i dati: sempre in fondo.
      if (!isLoading && messages !== undefined) {
        el.scrollTop = el.scrollHeight;
        anchoredOnceRef.current = true;
        nearBottomRef.current = true;
      }
      return;
    }
    if (nearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  });

  let lastDay: string | null = null;

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="min-h-0 flex-1 overflow-y-auto"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-1.5 px-4 py-4">
        {isLoading && <MessageListSkeleton />}

        {!isLoading && messages?.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <MessagesSquare
              aria-hidden
              className="size-8 text-muted-foreground/50"
            />
            <p className="text-sm text-muted-foreground">{emptyHint}</p>
          </div>
        )}

        {messages?.map((message, index) => {
          const day = dayKey(message.createdAt);
          const showSeparator = day !== lastDay;
          lastDay = day;

          return (
            <div key={message.id} className="contents">
              {showSeparator && (
                <div
                  className={cn(
                    "pt-4 pb-2 text-center",
                    index === 0 && "pt-1",
                  )}
                >
                  <span className="rounded-full bg-muted px-3 py-1 text-[11px] font-medium text-muted-foreground">
                    {formatDayLabel(message.createdAt, locale, {
                      today: t("chat.today"),
                      yesterday: t("chat.yesterday"),
                    })}
                  </span>
                </div>
              )}
              <MessageBubble
                message={message}
                agent={resolveAgent(message, agentsById)}
                showAuthor={conversationType === "group"}
                mentionNames={mentionNames}
                userName={userName}
              />
            </div>
          );
        })}

        {footer}
      </div>
    </div>
  );
}

// Scheletro della lista messaggi durante il primo fetch: bolle alternate
// destra/sinistra con larghezze variabili, come una conversazione reale.
function MessageListSkeleton() {
  const rows: { side: "left" | "right"; width: string }[] = [
    { side: "right", width: "w-2/5" },
    { side: "left", width: "w-3/5" },
    { side: "left", width: "w-1/2" },
    { side: "right", width: "w-1/3" },
  ];
  return (
    <div aria-hidden className="flex flex-col gap-2.5 py-2">
      {rows.map((row, index) => (
        <Skeleton
          key={index}
          className={cn(
            "h-9 rounded-2xl",
            row.width,
            row.side === "right"
              ? "self-end rounded-tr-sm"
              : "self-start rounded-tl-sm",
          )}
        />
      ))}
    </div>
  );
}

function resolveAgent(  message: ChatMessage,
  agentsById: Map<string, AgentInfo>,
): AgentDisplay | undefined {
  const fromList =
    (message.agentId && agentsById.get(message.agentId)) || undefined;
  if (fromList) return fromList;
  return message.agent ?? undefined;
}

function MessageBubble({
  message,
  agent,
  showAuthor,
  mentionNames,
  userName,
}: {
  message: ChatMessage;
  agent: AgentDisplay | undefined;
  showAuthor: boolean;
  mentionNames: string[];
  userName: string;
}) {
  if (message.authorType === "system") {
    return (
      <p className="self-center rounded-full bg-muted px-3 py-1 text-center text-xs text-muted-foreground italic">
        {message.content}
      </p>
    );
  }

  if (message.authorType === "user") {
    return (
      <div className="flex flex-col items-end">
        <div
          className={cn(
            "max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-3 py-2 text-sm break-words whitespace-pre-wrap text-primary-foreground sm:max-w-[75%]",
            message.mentionsUser && "ring-2 ring-amber-400/80",
          )}
        >
          {renderWithMentions(message.content, mentionNames, "user", userName)}
        </div>
      </div>
    );
  }

  return (
    <AgentBubble
      agent={agent}
      showAuthor={showAuthor}
      highlighted={message.mentionsUser}
    >
      {renderWithMentions(message.content, mentionNames, "agent", userName)}
    </AgentBubble>
  );
}

// Bolla di un agente: tinta sul colore dell'agente (leggibile in entrambi i
// temi via color-mix), emoji + nome sopra nella stanza di gruppo. Con
// `highlighted` il bordo si accentua: è il "ti hanno taggato".
export function AgentBubble({
  agent,
  showAuthor,
  highlighted = false,
  children,
}: {
  agent: AgentDisplay | undefined;
  showAuthor: boolean;
  highlighted?: boolean;
  children: ReactNode;
}) {
  const color = agent?.color ?? "#6B7280";
  return (
    <div className="flex flex-col items-start">
      {showAuthor && (
        <span className="mt-1 mb-0.5 ml-1 flex items-center gap-1.5 text-xs">
          <span aria-hidden>{agent?.emoji ?? "❔"}</span>
          <span
            className="font-medium"
            style={{
              color: `color-mix(in oklab, ${color} 75%, var(--foreground))`,
            }}
          >
            {agent?.name ?? "?"}
          </span>
        </span>
      )}
      <div
        className={cn(
          "max-w-[85%] rounded-2xl rounded-tl-sm border px-3 py-2 text-sm break-words whitespace-pre-wrap sm:max-w-[75%]",
          highlighted && "ring-2 ring-amber-400/80",
        )}
        style={{
          backgroundColor: `color-mix(in oklab, ${color} 16%, transparent)`,
          borderColor: `color-mix(in oklab, ${color} 40%, transparent)`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

// Evidenzia le menzioni "@Nome" con un chip. Nella bolla utente il chip è in
// tinta primary-foreground; in quella agente è un tint neutro, ambra se la
// menzione è l'handle dell'utente ("sei stato taggato").
function renderWithMentions(
  content: string,
  mentionNames: string[],
  bubble: "user" | "agent",
  userName: string,
): ReactNode {
  const matches = findMentions(content, mentionNames);
  if (matches.length === 0) return content;

  const nodes: ReactNode[] = [];
  let cursor = 0;
  matches.forEach((match, index) => {
    const end = match.index + 1 + match.name.length;
    if (match.index > cursor) nodes.push(content.slice(cursor, match.index));
    const isUserMention =
      match.name.toLowerCase() === userName.toLowerCase();
    nodes.push(
      <span
        key={`mention-${match.index}-${index}`}
        className={cn(
          "rounded-md px-1 py-px font-semibold",
          bubble === "user"
            ? "bg-primary-foreground/25"
            : isUserMention
              ? "bg-amber-500/30"
              : "bg-foreground/10",
        )}
      >
        {content.slice(match.index, end)}
      </span>,
    );
    cursor = end;
  });
  if (cursor < content.length) nodes.push(content.slice(cursor));
  return nodes;
}
