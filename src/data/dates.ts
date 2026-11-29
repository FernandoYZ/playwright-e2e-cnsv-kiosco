/** Suma días a una fecha `YYYY-MM-DD` (al mediodía UTC, para no cruzar de día por la zona horaria). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
