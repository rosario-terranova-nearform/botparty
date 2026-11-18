import { redirect } from "next/navigation";

// La home è la stanza di gruppo: "/chat/group" risolve l'id reale della
// conversazione group nella pagina dinamica. Il redirect lancia NEXT_REDIRECT
// in fase di prerender: opt-out dalla validazione instant-navigation per
// evitare rumore nei log di dev.
export const instant = false;

export default function Home() {
  redirect("/chat/group");
}
