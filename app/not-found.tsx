import { MessageSquareOff } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

// 404 dell'intera app: messaggio tradotto + via d'uscita verso la stanza di
// gruppo. Renderizzata dentro l'AppShell (la sidebar resta visibile).
export default async function NotFound() {
  const t = await getTranslations();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <MessageSquareOff
        aria-hidden
        className="size-10 text-muted-foreground/50"
      />
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("common.notFoundTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("common.notFoundDescription")}
        </p>
      </div>
      <Button asChild variant="outline" size="sm">
        <Link href="/chat/group">{t("common.notFoundAction")}</Link>
      </Button>
    </div>
  );
}
