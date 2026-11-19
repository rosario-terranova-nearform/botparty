import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { GeneralSettings } from "@/components/settings-general";
import { SettingsAgents } from "@/components/settings-agents";
import { Button } from "@/components/ui/button";

// Pagina impostazioni: header con back button (mobile) verso la lista, poi
// le due sezioni — Rubrica (gestione agenti) e Generali (preferenze app).
// Il guscio è server, le sezioni sono client (SWR + form).
export default async function SettingsPage() {
  const t = await getTranslations();

  return (
    <>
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
        <h1 className="px-2 text-base font-semibold">{t("settings.title")}</h1>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-4 py-6 pb-16">
          <SettingsAgents />
          <GeneralSettings />
        </div>
      </div>
    </>
  );
}
