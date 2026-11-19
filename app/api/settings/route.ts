import { connection } from "next/server";
import { jsonError, zodErrorMessage } from "@/lib/api";
import { getSettings, updateSettings } from "@/lib/settings";
import { settingsUpdateSchema } from "@/lib/validation";

// Settings app (tabella key-value): userHandle, maxAgentTurns, memoryWindow,
// typingSpeed. Lingua (cookie) e chiave OpenRouter (localStorage) restano
// fuori da qui. `connection()`: il DB va letto a ogni richiesta.
export async function GET() {
  await connection();
  return Response.json({ data: getSettings() });
}

// Upsert parziale: solo le chiavi presenti nel body vengono aggiornate.
// Risponde con le settings complete risultanti.
export async function PATCH(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "validation_error", "Invalid JSON body.");
  }

  const parsed = settingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "validation_error", zodErrorMessage(parsed.error));
  }

  return Response.json({ data: updateSettings(parsed.data) });
}
