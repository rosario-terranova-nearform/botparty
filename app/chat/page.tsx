import { getTranslations } from "next-intl/server";

// Indice /chat: su mobile qui la sidebar occupa tutto lo schermo (logica in
// AppShell); su desktop la colonna principale mostra un invito a scegliere
// una conversazione.
export default async function ChatIndexPage() {
  const t = await getTranslations();

  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <p className="text-sm text-muted-foreground">
        {t("chat.selectConversation")}
      </p>
    </div>
  );
}
