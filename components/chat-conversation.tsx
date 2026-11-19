"use client";

import { KeyRound } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Composer } from "@/components/composer";
import { MessageList } from "@/components/message-list";
import { StreamingBubble } from "@/components/streaming-bubble";
import { TypingIndicator } from "@/components/typing-indicator";
import { Button } from "@/components/ui/button";
import { useAgents } from "@/hooks/use-agents";
import { useConversationEvents } from "@/hooks/use-conversation-events";
import { useKeyStatus } from "@/hooks/use-key-status";
import { useMessages } from "@/hooks/use-messages";

// Corpo della conversazione: banner "nessuna chiave", lista messaggi con
// streaming/typing live (via SSE) e composer. Sequenza rigorosa: al massimo
// una bolla agente in streaming alla volta, esattamente come li emette
// l'orchestratore.
export function ChatConversation({
  conversationId,
  conversationType,
  agentName,
}: {
  conversationId: string;
  conversationType: "group" | "direct";
  agentName?: string;
}) {
  const t = useTranslations();
  const { messages, isLoading } = useMessages(conversationId);
  const { agents } = useAgents();
  const { source: keySource } = useKeyStatus();
  const { typingAgentId, streaming } = useConversationEvents(conversationId);

  const agentsById = useMemo(
    () => new Map((agents ?? []).map((agent) => [agent.id, agent])),
    [agents],
  );

  const typingAgent = typingAgentId
    ? agentsById.get(typingAgentId)
    : undefined;
  const streamingAgent = streaming
    ? agentsById.get(streaming.agentId)
    : undefined;

  const noKey = keySource === "none";

  return (
    <>
      {noKey && (
        <div className="flex shrink-0 items-center gap-3 border-b border-border bg-amber-500/10 px-4 py-2">
          <KeyRound
            aria-hidden
            className="size-4 shrink-0 text-amber-600 dark:text-amber-400"
          />
          <p className="min-w-0 flex-1 text-sm">{t("chat.noKeyBanner")}</p>
          <Button asChild size="sm" variant="outline">
            <Link href="/settings">{t("chat.noKeyBannerAction")}</Link>
          </Button>
        </div>
      )}

      <MessageList
        key={conversationId}
        messages={messages}
        isLoading={isLoading}
        conversationType={conversationType}
        agentsById={agentsById}
        emptyHint={
          conversationType === "group"
            ? t("chat.emptyGroup")
            : t("chat.emptyDirect", { name: agentName ?? "?" })
        }
        footer={
          <>
            {streaming && (
              <StreamingBubble
                agent={streamingAgent}
                text={streaming.text}
                showAuthor={conversationType === "group"}
              />
            )}
            {!streaming && typingAgentId && (
              <TypingIndicator name={typingAgent?.name ?? "?"} />
            )}
          </>
        }
      />

      <Composer
        conversationId={conversationId}
        conversationType={conversationType}
        agents={agents ?? []}
        disabled={noKey}
      />
    </>
  );
}
