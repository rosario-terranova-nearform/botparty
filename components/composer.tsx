"use client";

import { Megaphone, SendHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AgentInfo } from "@/hooks/use-agents";
import {
  appendMessage,
  messagesKey,
  type ChatMessage,
} from "@/hooks/use-messages";
import { useSettings } from "@/hooks/use-settings";
import { apiFetch } from "@/lib/api-client";
import { mentionsUser } from "@/lib/orchestrator/mentions";
import { cn } from "@/lib/utils";

// Stato della menzione in corso di digitazione: posizione della "@" nel
// testo e query digitata dopo di essa.
type MentionState = {
  start: number;
  query: string;
} | null;

const MAX_MENTION_SUGGESTIONS = 8;

// Trova una "@query" attiva alla posizione del caret: la "@" deve essere a
// inizio testo o dopo un non-carattere di parola (niente falsi positivi tipo
// email) e la query può contenere lettere, numeri, underscore e spazi (i
// nomi agente possono avere spazi).
function detectMention(el: HTMLTextAreaElement): MentionState {
  const caret = el.selectionStart ?? el.value.length;
  const upToCaret = el.value.slice(0, caret);
  const at = upToCaret.lastIndexOf("@");
  if (at === -1) return null;
  if (at > 0 && /[\p{L}\p{N}_]/u.test(upToCaret[at - 1])) return null;
  const query = upToCaret.slice(at + 1);
  if (!/^[\p{L}\p{N}_ ]{0,30}$/u.test(query)) return null;
  return { start: at, query };
}

// Composer del messaggio: textarea auto-resize (field-sizing: content),
// Enter invia / Shift+Enter a capo, autocomplete "@Nome" per i tag e toggle
// one-shot "Ask everyone" (solo gruppo). Il messaggio utente è ottimistico:
// appare subito e viene riconciliato al 202 della POST.
export function Composer({
  conversationId,
  conversationType,
  agents,
  disabled,
}: {
  conversationId: string;
  conversationType: "group" | "direct";
  agents: AgentInfo[];
  disabled: boolean;
}) {
  const t = useTranslations();
  const { mutate } = useSWRConfig();
  // Handle utente corrente (da /api/settings): il flag mentionsUser della
  // bolla ottimistica segue l'handle configurato, non una costante.
  const { settings } = useSettings();

  const [value, setValue] = useState("");
  const [askEveryone, setAskEveryone] = useState(false);
  const [mention, setMention] = useState<MentionState>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [sendFailed, setSendFailed] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // Id del popup menzioni: collega textarea e listbox via aria-controls /
  // aria-activedescendant per la navigazione da tastiera.
  const mentionListboxId = useId();

  // Tag e "ask everyone" hanno senso solo nel gruppo: nelle direct
  // l'orchestratore li ignora (l'agente risponde sempre).
  const isGroup = conversationType === "group";

  const mentionSuggestions =
    isGroup && mention
      ? agents
          .filter((agent) =>
            agent.name.toLowerCase().includes(mention.query.toLowerCase()),
          )
          .slice(0, MAX_MENTION_SUGGESTIONS)
      : [];
  const mentionOpen = mention !== null && mentionSuggestions.length > 0;
  const clampedIndex = Math.min(
    activeIndex,
    Math.max(mentionSuggestions.length - 1, 0),
  );

  function updateMention(el: HTMLTextAreaElement) {
    const next = detectMention(el);
    if (next?.start !== mention?.start) setActiveIndex(0);
    setMention(next);
  }

  function insertMention(agent: AgentInfo) {
    if (!mention) return;
    const el = textareaRef.current;
    const caret = el?.selectionStart ?? value.length;
    const insertion = `@${agent.name} `;
    const next = value.slice(0, mention.start) + insertion + value.slice(caret);
    setValue(next);
    setMention(null);
    // Dopo il render riporta focus e caret subito dopo il tag inserito.
    requestAnimationFrame(() => {
      const pos = mention.start + insertion.length;
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  }

  async function send() {
    const content = value.trim();
    if (!content || disabled) return;

    const ask = askEveryone;
    const optimisticId = `optimistic-${crypto.randomUUID()}`;
    const optimistic: ChatMessage = {
      id: optimisticId,
      conversationId,
      authorType: "user",
      agentId: null,
      content,
      mentionsUser: mentionsUser(content, settings.userHandle),
      createdAt: new Date().toISOString(),
      agent: null,
    };
    void mutate(
      messagesKey(conversationId),
      (current: ChatMessage[] | undefined) => appendMessage(current, optimistic),
      { revalidate: false },
    );

    setValue("");
    setMention(null);
    setAskEveryone(false);
    setSendFailed(false);
    textareaRef.current?.focus();

    try {
      const res = await apiFetch(
        `/api/conversations/${conversationId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, askEveryone: ask || undefined }),
        },
      );
      if (!res.ok) throw new Error(`POST failed with ${res.status}`);
      const json = (await res.json()) as { data: { messageId: string } };

      // Riconciliazione: la bolla ottimistica prende l'id reale del
      // messaggio persistito.
      void mutate(
        messagesKey(conversationId),
        (current: ChatMessage[] | undefined) =>
          current?.map((m) =>
            m.id === optimisticId ? { ...m, id: json.data.messageId } : m,
          ),
        { revalidate: false },
      );
      // Anteprima sidebar subito aggiornata col messaggio utente.
      void mutate("/api/conversations");
    } catch {
      // Fallita: togli la bolla ottimistica, ripristina la bozza e avvisa.
      void mutate(
        messagesKey(conversationId),
        (current: ChatMessage[] | undefined) =>
          current?.filter((m) => m.id !== optimisticId),
        { revalidate: false },
      );
      setValue(content);
      setSendFailed(true);
    }
  }

  return (
    <div className="relative shrink-0 border-t border-border">
      {mentionOpen && (
        <div
          id={mentionListboxId}
          role="listbox"
          aria-label={t("chat.mentionSuggestions")}
          className="absolute bottom-full left-4 z-10 mb-2 w-64 overflow-hidden rounded-xl border border-border bg-popover py-1 shadow-lg"
        >
          {mentionSuggestions.map((agent, index) => (
            <button
              key={agent.id}
              id={`${mentionListboxId}-${index}`}
              type="button"
              role="option"
              aria-selected={index === clampedIndex}
              // onMouseDown + preventDefault: il focus resta nella textarea.
              onMouseDown={(event) => {
                event.preventDefault();
                insertMention(agent);
              }}
              onMouseEnter={() => setActiveIndex(index)}
              className={cn(
                "flex w-full items-center gap-2 px-3 py-2 text-left text-sm",
                index === clampedIndex && "bg-accent",
              )}
            >
              <span aria-hidden>{agent.emoji}</span>
              <span className="truncate font-medium">@{agent.name}</span>
            </button>
          ))}
        </div>
      )}

      <div className="mx-auto w-full max-w-3xl px-4 py-3">
        {sendFailed && (
          <p role="alert" className="mb-2 text-xs text-destructive">
            {t("chat.sendFailed")}
          </p>
        )}
        <div className="flex items-end gap-2">
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              updateMention(event.target);
            }}
            onKeyDown={(event) => {
              if (mentionOpen) {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActiveIndex((i) =>
                    Math.min(i + 1, mentionSuggestions.length - 1),
                  );
                  return;
                }
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActiveIndex((i) => Math.max(i - 1, 0));
                  return;
                }
                if (event.key === "Enter" || event.key === "Tab") {
                  event.preventDefault();
                  const target = mentionSuggestions[clampedIndex];
                  if (target) insertMention(target);
                  return;
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  setMention(null);
                  return;
                }
              }
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void send();
              }
            }}
            onClick={(event) => updateMention(event.currentTarget)}
            onKeyUp={(event) => {
              // Frecce/Home/End col popup chiuso: rileva se il caret è
              // finito su una "@query" diversa.
              if (!mentionOpen) updateMention(event.currentTarget);
            }}
            rows={1}
            disabled={disabled}
            aria-label={t("chat.composerLabel")}
            aria-haspopup="listbox"
            aria-expanded={mentionOpen}
            aria-controls={mentionOpen ? mentionListboxId : undefined}
            aria-activedescendant={
              mentionOpen
                ? `${mentionListboxId}-${clampedIndex}`
                : undefined
            }
            placeholder={
              disabled
                ? t("chat.composerDisabledNoKey")
                : t("chat.composerPlaceholder")
            }
            className="max-h-40 min-h-9 flex-1 resize-none overflow-y-auto"
          />
          {isGroup && (
            <Button
              type="button"
              variant={askEveryone ? "default" : "ghost"}
              size="icon"
              aria-pressed={askEveryone}
              aria-label={t("chat.askEveryone")}
              title={t("chat.askEveryone")}
              disabled={disabled}
              onClick={() => setAskEveryone((v) => !v)}
            >
              <Megaphone />
            </Button>
          )}
          <Button
            type="button"
            size="icon"
            aria-label={t("chat.sendLabel")}
            disabled={disabled || !value.trim()}
            onClick={() => void send()}
          >
            <SendHorizontal />
          </Button>
        </div>
      </div>
    </div>
  );
}
