import { resolveApiKeySource } from "@/lib/ai/key";

// Dice alla UI da dove arriva la chiave (env / override locale / nessuna)
// senza mai esporre la chiave stessa.
export async function GET(request: Request) {
  return Response.json({ data: { source: resolveApiKeySource(request) } });
}
