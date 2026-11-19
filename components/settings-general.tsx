"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useKeyStatus } from "@/hooks/use-key-status";
import { useOpenRouterKey } from "@/hooks/use-openrouter-key";
import {
  type AppSettings,
  useSettings,
} from "@/hooks/use-settings";
import { setLocale } from "@/i18n/actions";
import type { Locale } from "@/i18n/config";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

// Stessa regola della validazione server (settingsUpdateSchema).
const HANDLE_PATTERN = /^@\S{1,29}$/;

type Feedback = { field: string; ok: boolean } | null;

// Sezione "Generali" della pagina impostazioni: lingua (cookie), handle,
// chiave OpenRouter (localStorage, mai sul server) e i parametri numerici /
// typing speed persistiti nella tabella settings via PATCH /api/settings.
// I campi testo/numero salvano al blur (o Invio), i toggle subito.
export function GeneralSettings() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { settings, mutate } = useSettings();
  const { key, setKey } = useOpenRouterKey();
  const { source: keySource } = useKeyStatus();

  const [feedback, setFeedback] = useState<Feedback>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  function flash(field: string, ok: boolean) {
    setFeedback({ field, ok });
    clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setFeedback(null), 2500);
  }

  // PATCH /api/settings: aggiorna la cache SWR condivisa (chiave
  // "/api/settings") così composer, message-list e sidebar ricevono subito
  // i nuovi valori senza reload.
  async function patchSettings(patch: Partial<AppSettings>): Promise<boolean> {
    try {
      const res = await apiFetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) return false;
      const json = (await res.json()) as { data: AppSettings };
      void mutate(json.data, { revalidate: false });
      return true;
    } catch {
      return false;
    }
  }

  async function changeLocale(value: string) {
    await setLocale(value as Locale);
    router.refresh();
  }

  return (
    <section
      aria-labelledby="settings-general-title"
      className="flex flex-col gap-4"
    >
      <h2
        id="settings-general-title"
        className="text-sm font-semibold tracking-wide text-muted-foreground uppercase"
      >
        {t("settings.generalTitle")}
      </h2>

      <div className="flex flex-col divide-y divide-border rounded-xl border border-border">
        <SettingRow label={t("settings.language")}>
          <Select value={locale} onValueChange={(v) => void changeLocale(v)}>
            <SelectTrigger className="w-full sm:w-56" aria-label={t("settings.language")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">{t("settings.languageEn")}</SelectItem>
              <SelectItem value="it">{t("settings.languageIt")}</SelectItem>
            </SelectContent>
          </Select>
        </SettingRow>

        <CommitTextField
          field="userHandle"
          label={t("settings.userHandle")}
          hint={t("settings.userHandleHint")}
          committed={settings.userHandle}
          onCommit={async (value) => {
            // Formato handle controllato qui (il server fa lo stesso via
            // zod): niente PATCH se invalido, solo feedback di errore.
            if (!HANDLE_PATTERN.test(value)) {
              flash("userHandle", false);
              return false;
            }
            const ok = await patchSettings({ userHandle: value });
            flash("userHandle", ok);
            return ok;
          }}
          feedback={feedback}
        />

        <ApiKeyField
          draft={key ?? ""}
          source={keySource}
          onSave={(value) => {
            setKey(value || null);
            flash("apiKey", true);
          }}
          feedback={feedback}
        />

        <CommitNumberField
          field="maxAgentTurns"
          label={t("settings.maxTurns")}
          hint={t("settings.maxTurnsHint")}
          committed={settings.maxAgentTurns}
          min={0}
          max={20}
          onCommit={async (value) => {
            const ok = await patchSettings({ maxAgentTurns: value });
            flash("maxAgentTurns", ok);
            return ok;
          }}
          feedback={feedback}
        />

        <CommitNumberField
          field="memoryWindow"
          label={t("settings.memoryWindow")}
          hint={t("settings.memoryWindowHint")}
          committed={settings.memoryWindow}
          min={10}
          max={200}
          onCommit={async (value) => {
            const ok = await patchSettings({ memoryWindow: value });
            flash("memoryWindow", ok);
            return ok;
          }}
          feedback={feedback}
        />

        <SettingRow
          label={t("settings.typingSpeed")}
          feedback={feedback}
          field="typingSpeed"
        >
          <div
            role="group"
            aria-label={t("settings.typingSpeed")}
            className="flex rounded-lg border border-border p-0.5"
          >
            {(["realistic", "instant"] as const).map((speed) => (
              <button
                key={speed}
                type="button"
                aria-pressed={settings.typingSpeed === speed}
                onClick={() => {
                  if (settings.typingSpeed === speed) return;
                  void patchSettings({ typingSpeed: speed }).then((ok) =>
                    flash("typingSpeed", ok),
                  );
                }}
                className={cn(
                  "rounded-md px-3 py-1 text-sm transition-colors",
                  settings.typingSpeed === speed
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                {speed === "realistic"
                  ? t("settings.typingRealistic")
                  : t("settings.typingInstant")}
              </button>
            ))}
          </div>
        </SettingRow>
      </div>
    </section>
  );
}

// Riga label + controllo, con feedback "Salvato"/errore opzionale.
function SettingRow({
  label,
  hint,
  field,
  feedback,
  children,
}: {
  label: string;
  hint?: string;
  field?: string;
  feedback?: Feedback;
  children: React.ReactNode;
}) {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        {field && feedback?.field === field && (
          <p
            role="status"
            className={cn(
              "text-xs",
              feedback.ok ? "text-green-600 dark:text-green-400" : "text-destructive",
            )}
          >
            {feedback.ok ? t("settings.saved") : t("settings.saveFailed")}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

// Campo testo con salvataggio a blur/Invio. Lo stato locale non viene
// clobberato da una rivalidazione SWR mentre l'utente sta scrivendo (dirty
// flag), e resta in caso di errore per permettere la correzione.
function CommitTextField({
  field,
  label,
  hint,
  committed,
  onCommit,
  feedback,
}: {
  field: string;
  label: string;
  hint?: string;
  committed: string;
  onCommit: (value: string) => Promise<boolean>;
  feedback: Feedback;
}) {
  const [value, setValue] = useState(committed);
  const dirty = useRef(false);

  useEffect(() => {
    if (!dirty.current) setValue(committed);
  }, [committed]);

  function commit() {
    const next = value.trim();
    if (next === committed) {
      dirty.current = false;
      setValue(committed);
      return;
    }
    // Se il commit fallisce il testo resta (dirty) per essere corretto.
    void onCommit(next).then((ok) => {
      if (ok) dirty.current = false;
    });
  }

  return (
    <SettingRow label={label} hint={hint} field={field} feedback={feedback}>
      <Input
        value={value}
        onChange={(event) => {
          dirty.current = true;
          setValue(event.target.value);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className="w-full sm:w-56"
        autoComplete="off"
        aria-label={label}
      />
    </SettingRow>
  );
}

// Campo numerico con commit a blur/Invio; fuori range o NaN → niente PATCH,
// feedback di errore (il server applica la stessa validazione).
function CommitNumberField({
  field,
  label,
  hint,
  committed,
  min,
  max,
  onCommit,
  feedback,
}: {
  field: string;
  label: string;
  hint?: string;
  committed: number;
  min: number;
  max: number;
  onCommit: (value: number) => Promise<boolean>;
  feedback: Feedback;
}) {
  const [value, setValue] = useState(String(committed));
  const dirty = useRef(false);

  useEffect(() => {
    if (!dirty.current) setValue(String(committed));
  }, [committed]);

  function commit() {
    const parsed = Number(value);
    if (value.trim() !== "" && Number.isInteger(parsed) && parsed >= min && parsed <= max) {
      if (parsed === committed) {
        dirty.current = false;
      } else {
        void onCommit(parsed).then((ok) => {
          if (ok) dirty.current = false;
        });
        return;
      }
    }
    // Fuori range o non numerico: ripristina il valore corrente.
    setValue(String(committed));
    dirty.current = false;
  }

  return (
    <SettingRow label={label} hint={hint} field={field} feedback={feedback}>
      <Input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          dirty.current = true;
          setValue(event.target.value);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className="w-full sm:w-28"
        aria-label={label}
      />
    </SettingRow>
  );
}

// Chiave OpenRouter: salvata SOLO in localStorage (mai inviata/persistita
// sul server); svuotando il campo l'override viene rimosso e torna a valere
// la chiave di .env.local. Il salvataggio emette l'evento che fa
// rivalidare useKeyStatus: banner e composer si sbloccano senza reload.
function ApiKeyField({
  draft: committed,
  source,
  onSave,
  feedback,
}: {
  draft: string;
  source: "env" | "local" | "none" | undefined;
  onSave: (value: string) => void;
  feedback: Feedback;
}) {
  const t = useTranslations();
  const [value, setValue] = useState(committed);
  const dirty = useRef(false);

  useEffect(() => {
    if (!dirty.current) setValue(committed);
  }, [committed]);

  return (
    <SettingRow
      label={t("settings.apiKey")}
      hint={
        source === "env" ? t("settings.apiKeyEnvHint") : t("settings.apiKeyHint")
      }
      field="apiKey"
      feedback={feedback}
    >
      <Input
        type="password"
        placeholder={t("settings.apiKeyPlaceholder")}
        value={value}
        onChange={(event) => {
          dirty.current = true;
          setValue(event.target.value);
        }}
        onBlur={() => {
          const next = value.trim();
          if (next === committed) {
            dirty.current = false;
            setValue(committed);
            return;
          }
          onSave(next);
          dirty.current = false;
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className="w-full sm:w-56"
        autoComplete="off"
        aria-label={t("settings.apiKey")}
      />
    </SettingRow>
  );
}
