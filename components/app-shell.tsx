"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/sidebar";
import { cn } from "@/lib/utils";

// Scheletro a due colonne stile WhatsApp/iMessage. Su desktop la sidebar è
// fissa a 320px; sotto i 768px si naviga avanti/indietro: la lista delle
// conversazioni vive su /chat (sidebar a tutto schermo), mentre conversazioni
// e impostazioni occupano tutto il viewport con back button verso /chat.
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isListRoute = pathname === "/chat";

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside
        className={cn(
          "w-full flex-col border-r border-border bg-sidebar text-sidebar-foreground md:flex md:w-80 md:shrink-0",
          isListRoute ? "flex" : "hidden",
        )}
      >
        <Sidebar />
      </aside>
      <main
        className={cn(
          "min-w-0 flex-1 flex-col bg-background",
          isListRoute ? "hidden md:flex" : "flex",
        )}
      >
        {children}
      </main>
    </div>
  );
}
