"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import type { AgentInfo } from "@/hooks/use-agents";
import { AGENT_COLOR_PALETTE, pickAgentColor } from "@/lib/agents/defaults";
import { apiFetch, apiFetcher } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { agentCreateSchema, type AgentCreateInput } from "@/lib/validation";

// Shape dei modelli di GET /api/models (già filtrati a costo zero lato server).
type FreeModel = {
  id: string;
  name: string;
  contextLength: number;
};

const DEFAULT_MODEL = "openrouter/free";

// Emoji: input testo semplice, il picker nativo del sistema operativo fa il
// resto. maxLength in code unit: una sequenza ZWJ (es. famiglia) può arrivare
// a 8; il refine zod garantisce comunque un singolo grapheme.
const EMOJI_MAX_LENGTH = 8;
const SYSTEM_PROMPT_MAX = 2000;

function toFormValues(
  agent: AgentInfo | null,
  usedColors: string[],
): AgentCreateInput {
  if (agent) {
    return {
      name: agent.name,
      emoji: agent.emoji,
      systemPrompt: agent.systemPrompt,
      loquacity: agent.loquacity,
      model: agent.model,
      color: agent.color,
    };
  }
  return {
    name: "",
    emoji: "",
    systemPrompt: "",
    loquacity: 50,
    model: DEFAULT_MODEL,
    color: pickAgentColor(usedColors),
  };
}

// Raggruppa i modelli per provider (la parte prima di "/") e garantisce che
// il modello attualmente selezionato abbia sempre una voce selezionabile,
// anche se non compare nella lista upstream (es. openrouter/free).
function groupByProvider(
  models: FreeModel[] | undefined,
  currentModel: string,
): { provider: string; models: FreeModel[] }[] {
  const byProvider = new Map<string, FreeModel[]>();
  for (const model of models ?? []) {
    const provider = model.id.split("/")[0] || model.id;
    const list = byProvider.get(provider) ?? [];
    list.push(model);
    byProvider.set(provider, list);
  }
  if (
    currentModel &&
    !(models ?? []).some((model) => model.id === currentModel)
  ) {
    const provider = currentModel.split("/")[0] || currentModel;
    const list = byProvider.get(provider) ?? [];
    list.unshift({ id: currentModel, name: currentModel, contextLength: 0 });
    byProvider.set(provider, list);
  }
  return [...byProvider.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([provider, list]) => ({
      provider,
      models: [...list].sort((a, b) => a.name.localeCompare(b.name)),
    }));
}

// Sheet laterale per creare/modificare un agente. Validazione client con lo
// stesso schema zod delle API; il conflitto di nome (409) arriva dal server
// e diventa un errore inline sul campo name.
export function AgentFormSheet({
  open,
  onOpenChange,
  agent,
  agents,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = creazione, altrimenti l'agente da modificare.
  agent: AgentInfo | null;
  agents: AgentInfo[];
  onSaved: () => void;
}) {
  const t = useTranslations();
  const { data: models, error: modelsError } = useSWR<FreeModel[]>(
    "/api/models",
    apiFetcher,
  );

  const usedColors = useMemo(() => agents.map((a) => a.color), [agents]);

  const form = useForm<AgentCreateInput>({
    resolver: zodResolver(agentCreateSchema),
    defaultValues: toFormValues(agent, usedColors),
  });

  // Ogni apertura riparte dai valori correnti (creazione vuota o agente).
  useEffect(() => {
    if (open) form.reset(toFormValues(agent, usedColors));
  }, [open, agent, usedColors, form]);

  const currentModel = useWatch({ control: form.control, name: "model" });
  const systemPrompt = useWatch({ control: form.control, name: "systemPrompt" });
  const modelGroups = useMemo(
    () => groupByProvider(models, currentModel),
    [models, currentModel],
  );

  async function onSubmit(values: AgentCreateInput) {
    const res = await apiFetch(
      agent ? `/api/agents/${agent.id}` : "/api/agents",
      {
        method: agent ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      },
    );
    if (res.status === 409) {
      form.setError("name", { message: t("agents.nameTaken") });
      return;
    }
    if (!res.ok) {
      form.setError("root", { message: t("common.somethingWentWrong") });
      return;
    }
    onSaved();
    onOpenChange(false);
  }

  // Gli errori zod sono in inglese (stessa convenzione delle risposte API);
  // i due casi attesi sul nome hanno una traduzione dedicata.
  const rawNameError = form.formState.errors.name?.message;
  const nameError = rawNameError
    ? rawNameError.includes("@") && rawNameError !== t("agents.nameTaken")
      ? t("agents.nameNoAt")
      : rawNameError
    : undefined;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>
            {agent ? t("agents.editAgent") : t("agents.newAgent")}
          </SheetTitle>
          <SheetDescription>
            {agent
              ? t("agents.editAgentDescription")
              : t("agents.newAgentDescription")}
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-1 flex-col gap-5 px-4 pb-4"
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="agent-name">{t("agents.name")}</Label>
            <Input
              id="agent-name"
              autoComplete="off"
              aria-invalid={!!form.formState.errors.name}
              {...form.register("name")}
            />
            {nameError && (
              <p className="text-xs text-destructive">{nameError}</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="agent-emoji">{t("agents.emoji")}</Label>
            <Input
              id="agent-emoji"
              maxLength={EMOJI_MAX_LENGTH}
              className="w-20 text-center text-xl"
              autoComplete="off"
              aria-invalid={!!form.formState.errors.emoji}
              {...form.register("emoji")}
            />
            {form.formState.errors.emoji && (
              <p className="text-xs text-destructive">
                {form.formState.errors.emoji.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="agent-prompt">{t("agents.personality")}</Label>
            <Textarea
              id="agent-prompt"
              rows={6}
              maxLength={SYSTEM_PROMPT_MAX}
              aria-invalid={!!form.formState.errors.systemPrompt}
              {...form.register("systemPrompt")}
            />
            <div className="flex items-center justify-between gap-2">
              {form.formState.errors.systemPrompt ? (
                <p className="text-xs text-destructive">
                  {form.formState.errors.systemPrompt.message}
                </p>
              ) : (
                <span />
              )}
              <p className="shrink-0 text-xs text-muted-foreground">
                {t("agents.characters", { count: systemPrompt?.length ?? 0 })}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>{t("agents.loquacity")}</Label>
            <Controller
              control={form.control}
              name="loquacity"
              render={({ field }) => (
                <div className="flex items-center gap-3">
                  <Slider
                    className="flex-1"
                    min={0}
                    max={100}
                    step={1}
                    value={[field.value]}
                    onValueChange={(value) => field.onChange(value[0])}
                  />
                  <span className="w-10 text-right text-sm tabular-nums">
                    {field.value}
                  </span>
                </div>
              )}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label>{t("agents.model")}</Label>
            <Controller
              control={form.control}
              name="model"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {modelGroups.map((group) => (
                      <SelectGroup key={group.provider}>
                        <SelectLabel>{group.provider}</SelectLabel>
                        {group.models.map((model) => (
                          <SelectItem key={model.id} value={model.id}>
                            {model.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {modelsError && (
              <p className="text-xs text-muted-foreground">
                {t("agents.modelLoadError")}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label>{t("agents.color")}</Label>
            <Controller
              control={form.control}
              name="color"
              render={({ field }) => (
                <div
                  role="radiogroup"
                  aria-label={t("agents.color")}
                  className="flex flex-wrap gap-2"
                >
                  {AGENT_COLOR_PALETTE.map((color) => (
                    <button
                      key={color}
                      type="button"
                      role="radio"
                      aria-checked={field.value === color}
                      aria-label={color}
                      title={color}
                      onClick={() => field.onChange(color)}
                      className={cn(
                        "size-7 rounded-full border-2 transition-transform",
                        field.value === color
                          ? "scale-110 border-foreground"
                          : "border-transparent hover:scale-105",
                      )}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              )}
            />
          </div>

          {form.formState.errors.root && (
            <p role="alert" className="text-sm text-destructive">
              {form.formState.errors.root.message}
            </p>
          )}

          <SheetFooter className="mt-auto px-0">
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {t("common.save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("common.cancel")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
