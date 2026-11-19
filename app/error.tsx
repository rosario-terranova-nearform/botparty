"use client";

import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

// Error boundary del segmento root: intercetta gli errori di rendering delle
// pagine (chat, settings, ...) lasciando intatti layout e sidebar. Il
// bottone riprova il render del segmento via `retry` (Next 16).
export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const t = useTranslations();

  useEffect(() => {
    // Errore runtime inatteso: log locale (app solo locale, niente reporting).
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center"
    >
      <TriangleAlert
        aria-hidden
        className="size-10 text-muted-foreground/50"
      />
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("common.somethingWentWrong")}
      </h1>
      <Button variant="outline" size="sm" onClick={() => retry()}>
        {t("common.tryAgain")}
      </Button>
    </div>
  );
}
