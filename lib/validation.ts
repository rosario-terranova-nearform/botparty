import { z } from "zod";

// Conta i grapheme (non i code point): emoji con ZWJ, modificatori di
// skin tone e bandiere contano come un singolo carattere visibile.
const graphemeSegmenter = new Intl.Segmenter("en", { granularity: "grapheme" });

function isSingleGrapheme(value: string): boolean {
  return [...graphemeSegmenter.segment(value)].length === 1;
}

// Schema agente condiviso da POST/PATCH /api/agents. Il nome è il meccanismo
// di tagging (@Nome): univoco case-insensitive (controllo a livello di route)
// e senza "@" per evitare ambiguità nel parsing delle mention.
export const agentCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required.")
    .max(30, "Name must be at most 30 characters.")
    .regex(/^[^@]*$/, "Name cannot contain '@' (it would break @mentions)."),
  emoji: z
    .string()
    .trim()
    .refine(isSingleGrapheme, "Emoji must be a single character (one grapheme)."),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value like #3B82F6.")
    .optional(),
  systemPrompt: z
    .string()
    .trim()
    .min(10, "System prompt must be at least 10 characters.")
    .max(2000, "System prompt must be at most 2000 characters."),
  loquacity: z
    .number()
    .int("Loquacity must be an integer.")
    .min(0, "Loquacity must be between 0 and 100.")
    .max(100, "Loquacity must be between 0 and 100."),
  model: z.string().trim().min(1, "Model is required."),
});

export const agentUpdateSchema = agentCreateSchema.partial();

export type AgentCreateInput = z.infer<typeof agentCreateSchema>;
export type AgentUpdateInput = z.infer<typeof agentUpdateSchema>;

// Body di POST /api/conversations/direct: get-or-create della chat 1:1.
export const directConversationCreateSchema = z.object({
  agentId: z.string().trim().min(1, "agentId is required."),
});

export type DirectConversationCreateInput = z.infer<
  typeof directConversationCreateSchema
>;

// Body di POST /api/conversations/[id]/messages.
// askEveryone (solo gruppo): tutti gli agenti rispondono, in ordine casuale.
export const messageCreateSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(4000, "Message must be at most 4000 characters."),
  askEveryone: z.boolean().optional(),
});

export type MessageCreateInput = z.infer<typeof messageCreateSchema>;

// Body di PATCH /api/settings: tutte le chiavi opzionali, almeno una
// presente. Gli stessi range sono replicati come rete di sicurezza in
// lib/settings.ts (lettura difensiva dalla tabella).
export const settingsUpdateSchema = z
  .object({
    userHandle: z
      .string()
      .trim()
      .regex(
        /^@\S{1,29}$/,
        "Handle must start with '@' followed by 1-29 non-space characters.",
      ),
    maxAgentTurns: z
      .number()
      .int("Max agent turns must be an integer.")
      .min(0, "Max agent turns must be between 0 and 20.")
      .max(20, "Max agent turns must be between 0 and 20."),
    memoryWindow: z
      .number()
      .int("Memory window must be an integer.")
      .min(10, "Memory window must be between 10 and 200.")
      .max(200, "Memory window must be between 10 and 200."),
    typingSpeed: z.enum(["realistic", "instant"]),
  })
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one setting is required.",
  });

export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;
