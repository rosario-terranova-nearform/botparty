"use client";

import { AgentBubble, type AgentDisplay } from "@/components/message-list";

// Bolla agente che si riempie token per token durante gli eventi SSE
// chunk/typing. Stessa veste delle bolle persistite (vedi AgentBubble); il
// cursore pulsante marca che il testo è parziale.
export function StreamingBubble({
  agent,
  text,
  showAuthor,
}: {
  agent: AgentDisplay | undefined;
  text: string;
  showAuthor: boolean;
}) {
  return (
    <AgentBubble agent={agent} showAuthor={showAuthor}>
      {text}
      <span
        aria-hidden
        className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-foreground/60 align-text-bottom"
      />
    </AgentBubble>
  );
}
