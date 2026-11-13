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
