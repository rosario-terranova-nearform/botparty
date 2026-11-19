import { createId } from "@paralleldrive/cuid2";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const agents = sqliteTable("agents", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => createId()),
  name: text("name").notNull().unique(),
  emoji: text("emoji").notNull(),
  color: text("color").notNull(),
  systemPrompt: text("system_prompt").notNull(),
  loquacity: integer("loquacity").notNull(),
  model: text("model").notNull().default("openrouter/free"),
  isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const conversations = sqliteTable("conversations", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => createId()),
  type: text("type", { enum: ["group", "direct"] }).notNull(),
  agentId: text("agent_id").references(() => agents.id, { onDelete: "set null" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const messages = sqliteTable("messages", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => createId()),
  conversationId: text("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  authorType: text("author_type", { enum: ["user", "agent", "system"] }).notNull(),
  agentId: text("agent_id").references(() => agents.id, { onDelete: "set null" }),
  content: text("content").notNull(),
  mentionsUser: integer("mentions_user", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Key-value per le preferenze app editabili da /settings (task 09):
// userHandle, maxAgentTurns, memoryWindow, typingSpeed. Le due eccezioni
// restano fuori: locale nel cookie, chiave OpenRouter in localStorage.
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Agent = typeof agents.$inferSelect;
export type NewAgent = typeof agents.$inferInsert;
export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type Setting = typeof settings.$inferSelect;
