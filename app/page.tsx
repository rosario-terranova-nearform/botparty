import { getTranslations } from "next-intl/server";

// Temporary placeholder to verify i18n (task 02). Replaced by the app shell in task 07.
export default async function Home() {
  const t = await getTranslations();

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">
        {t("common.appName")}
      </h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        {t("chat.emptyGroup")}
      </p>
      <p className="text-sm text-zinc-500">{t("settings.title")}</p>
    </main>
  );
}
