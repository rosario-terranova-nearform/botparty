import { eq } from "drizzle-orm";
import { DEFAULT_AGENTS } from "../agents/defaults";
import { db } from "./index";
import { agents, conversations } from "./schema";

function seed() {
  const group = db.select().from(conversations).where(eq(conversations.type, "group")).all();
  if (group.length === 0) {
    db.insert(conversations).values({ type: "group" }).run();
    console.log("Stanza di gruppo creata.");
  } else {
    console.log("Stanza di gruppo già presente, skip.");
  }

  for (const agent of DEFAULT_AGENTS) {
    const existing = db.select().from(agents).where(eq(agents.name, agent.name)).all();
    if (existing.length === 0) {
      db.insert(agents).values(agent).run();
      console.log(`Agente ${agent.name} creato.`);
    } else {
      console.log(`Agente ${agent.name} già presente, skip.`);
    }
  }
}

seed();
