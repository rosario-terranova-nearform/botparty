"use client";

import { MessageSquare, Pencil, Trash2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { AgentFormSheet } from "@/components/agent-form-sheet";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useAgents, type AgentInfo } from "@/hooks/use-agents";
import { apiFetch } from "@/lib/api-client";

// Sezione "Rubrica" della pagina impostazioni: lista agenti con azioni
// (apri chat direct, modifica, elimina), creazione via sheet laterale e
// ripristino dei 5 agenti default (con conferma).
export function SettingsAgents() {
  const t = useTranslations();
  const { agents, isLoading, mutate } = useAgents();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<AgentInfo | null>(null);

  function openNewAgent() {
    setEditing(null);
    setSheetOpen(true);
  }

  function openEdit(agent: AgentInfo) {
    setEditing(agent);
    setSheetOpen(true);
  }

  return (
    <section aria-labelledby="settings-agents-title" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id="settings-agents-title" className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {t("settings.agentsTitle")}
        </h2>
        <Button size="sm" variant="outline" onClick={openNewAgent}>
          <UserPlus />
          {t("settings.addAgent")}
        </Button>
      </div>

      {isLoading && (
        <p className="py-4 text-sm text-muted-foreground">{t("common.loading")}</p>
      )}

      {!isLoading && agents?.length === 0 && (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border p-4">
          <p className="text-sm text-muted-foreground">{t("settings.emptyAgents")}</p>
          <RestoreDefaultsButton onRestored={mutate} />
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {agents?.map((agent) => (
          <AgentRow
            key={agent.id}
            agent={agent}
            onChanged={mutate}
            onEdit={() => openEdit(agent)}
          />
        ))}
      </ul>

      {agents && agents.length > 0 && (
        <div>
          <RestoreDefaultsButton onRestored={mutate} />
        </div>
      )}

      <AgentFormSheet
        key={editing?.id ?? "new"}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        agent={editing}
        agents={agents ?? []}
        onSaved={mutate}
      />
    </section>
  );
}

// Riga agente: emoji + nome (click → direct chat), badge modello, slider
// loquacità read-only, azioni edit/delete.
function AgentRow({
  agent,
  onChanged,
  onEdit,
}: {
  agent: AgentInfo;
  onChanged: () => void;
  onEdit: () => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  const { mutate: globalMutate } = useSWRConfig();
  const [opening, setOpening] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Get-or-create della direct con l'agente, poi navigazione alla chat.
  async function openChat() {
    if (opening) return;
    setOpening(true);
    try {
      const res = await apiFetch("/api/conversations/direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: agent.id }),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data: { id: string } };
      // La sidebar mostra subito la nuova direct.
      void globalMutate("/api/conversations");
      router.push(`/chat/${json.data.id}`);
    } finally {
      setOpening(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await apiFetch(`/api/agents/${agent.id}`, {
        method: "DELETE",
      });
      if (!res.ok) return;
      onChanged();
      void globalMutate("/api/conversations");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <li className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5">
      <button
        type="button"
        onClick={openChat}
        disabled={opening}
        title={t("settings.openChat")}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Avatar className="size-9 border border-border bg-background">
          <AvatarFallback className="bg-transparent text-base">
            {agent.emoji}
          </AvatarFallback>
        </Avatar>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-medium">{agent.name}</span>
            <Badge variant="secondary" className="max-w-44 truncate font-normal">
              {agent.model}
            </Badge>
          </span>
          <span className="flex items-center gap-2">
            <Slider
              value={[agent.loquacity]}
              min={0}
              max={100}
              disabled
              aria-label={t("agents.loquacity")}
              className="w-24"
            />
            <span className="text-xs text-muted-foreground tabular-nums">
              {agent.loquacity}
            </span>
          </span>
        </span>
        <MessageSquare
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
      </button>

      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("common.edit")}
        onClick={onEdit}
      >
        <Pencil />
      </Button>

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("common.delete")}
          >
            <Trash2 className="text-destructive" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("agents.deleteTitle", { name: agent.name })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("agents.deleteDescription")}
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
    </li>
  );
}

// Ripristino dei 5 agenti default (upsert per nome, i custom restano).
function RestoreDefaultsButton({ onRestored }: { onRestored: () => void }) {
  const t = useTranslations();
  const [restoring, setRestoring] = useState(false);

  async function handleRestore() {
    setRestoring(true);
    try {
      const res = await apiFetch("/api/agents/restore-defaults", {
        method: "POST",
      });
      if (!res.ok) return;
      onRestored();
    } finally {
      setRestoring(false);
    }
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t("settings.restoreDefaults")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("settings.restoreDefaultsTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("settings.restoreDefaultsDescription")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction disabled={restoring} onClick={handleRestore}>
            {t("common.restore")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
