import { z } from "zod";

// Lista dei modelli OpenRouter a costo zero. Endpoint pubblico, nessuna
// chiave richiesta. Cache in-memory di 5 minuti per non martellare l'API.

const CACHE_TTL_MS = 5 * 60 * 1000;
const MODELS_URL = "https://openrouter.ai/api/v1/models";

const upstreamSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      context_length: z.number().nullish(),
      pricing: z
        .object({
          prompt: z.string().nullish(),
          completion: z.string().nullish(),
        })
        .nullish(),
    }),
  ),
});

type FreeModel = {
  id: string;
  name: string;
  contextLength: number;
};

let cache: { models: FreeModel[]; fetchedAt: number } | null = null;

export async function GET() {
  if (cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
    return Response.json({ data: cache.models });
  }

  try {
    const res = await fetch(MODELS_URL);
    if (!res.ok) {
      throw new Error(`OpenRouter responded with ${res.status}`);
    }
    const parsed = upstreamSchema.safeParse(await res.json());
    if (!parsed.success) {
      throw new Error("Unexpected response shape from OpenRouter");
    }

    const models: FreeModel[] = parsed.data.data
      .filter(
        (m) =>
          Number(m.pricing?.prompt ?? 1) === 0 &&
          Number(m.pricing?.completion ?? 1) === 0,
      )
      .map((m) => ({
        id: m.id,
        name: m.name,
        contextLength: m.context_length ?? 0,
      }));

    cache = { models, fetchedAt: Date.now() };
    return Response.json({ data: models });
  } catch {
    return Response.json(
      {
        error: {
          code: "models_fetch_failed",
          message: "Could not fetch the model list from OpenRouter.",
        },
      },
      { status: 502 },
    );
  }
}
