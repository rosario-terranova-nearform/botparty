import type { ZodError } from "zod";

// Risposte API consistenti: { data } per il successo, { error: { code, message } }
// per gli errori. Questo helper costruisce la forma di errore.
export function jsonError(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

// Appiattisce le issue zod in un messaggio unico e leggibile,
// es. "loquacity: Loquacity must be between 0 and 100."
export function zodErrorMessage(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join(".") || "body";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
}
