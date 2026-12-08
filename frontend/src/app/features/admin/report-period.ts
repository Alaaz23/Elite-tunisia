export const MAX_REPORT_DAYS = 366;

export function isoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Returns an error message for an invalid period, or null when the period can be requested. */
export function reportPeriodError(from: string, to: string): string | null {
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  if (!from || !to || days < 0) return 'La date de début doit précéder la date de fin.';
  if (days >= MAX_REPORT_DAYS) return 'La période ne peut pas dépasser un an.';
  return null;
}
