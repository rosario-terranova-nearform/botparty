import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

// Guscio delle impostazioni: header con back button (mobile) verso la lista.
// Rubrica agenti e impostazioni generali arrivano con il task 09.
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
    </>
  );
}
