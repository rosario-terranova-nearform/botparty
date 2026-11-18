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
