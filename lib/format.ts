// Timestamp relativo per l'anteprima in sidebar ("now", "5 minutes ago", ...),
// localizzato via Intl.RelativeTimeFormat con la locale attiva.
export function formatRelativeTime(
  value: string | Date,
  locale: string,
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });

  const steps: [limit: number, unit: Intl.RelativeTimeFormatUnit][] = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [7, "day"],
    [4.345, "week"],
    [12, "month"],
    [Number.POSITIVE_INFINITY, "year"],
  ];

  let duration = (date.getTime() - Date.now()) / 1000;
  for (const [limit, unit] of steps) {
    if (Math.abs(duration) < limit) {
      return formatter.format(Math.round(duration), unit);
    }
    duration /= limit;
  }
  return formatter.format(Math.round(duration), "year");
}

// Etichetta per i separatori data nella lista messaggi: "Oggi"/"Ieri"
// (tradotte dal chiamante) per i due giorni più recenti, altrimenti la data
// estesa localizzata (con anno solo se diverso da quello corrente).
export function formatDayLabel(
  value: string | Date,
  locale: string,
  labels: { today: string; yesterday: string },
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const now = new Date();
  const diffDays = Math.round(
    (startOfDay(now) - startOfDay(date)) / 86_400_000,
  );
  if (diffDays === 0) return labels.today;
  if (diffDays === 1) return labels.yesterday;
  const sameYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

// Chiave di raggruppamento per giorno (per i separatori data).
export function dayKey(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
