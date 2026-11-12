import { z } from "zod";
import { resolveApiKey } from "@/lib/ai/key";
import { streamAgentReply } from "@/lib/ai/openrouter";

// Route di test temporanea (task 03), da rimuovere nel task 10.
// POST { prompt } → streama una risposta di testo con openrouter/free.

const bodySchema = z.object({
  prompt: z.string().min(1),
});

export async function POST(request: Request) {
  const apiKey = resolveApiKey(request);
  if (!apiKey) {
    return Response.json(
      {
        error: {
          code: "missing_api_key",
          message:
            "No OpenRouter API key configured. Set OPENROUTER_API_KEY in .env.local or add one in Settings.",
        },
      },
      { status: 401 },
    );
  }

  const parsed = bodySchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return Response.json(
      {
        error: {
          code: "invalid_body",
          message: "Request body must be { prompt: string }.",
        },
      },
      { status: 400 },
    );
  }

  const result = streamAgentReply({
    apiKey,
    system: "You are a helpful assistant. Reply briefly.",
    transcript: parsed.data.prompt,
  });

  return result.toTextStreamResponse();
}
