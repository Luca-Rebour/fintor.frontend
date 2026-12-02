export function toCalendarDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${String(date.getFullYear()).padStart(4, "0")}-${month}-${day}`;
}

export function parseCalendarDate(value: string): Date {
  // Parse the API's date-only value as a calendar day in the device's timezone.
  return new Date(`${value.slice(0, 10)}T12:00:00`);
}

export function formatCalendarDate(value: string, locale: string, includeYear = false): string {
  const date = parseCalendarDate(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(locale, {
    month: includeYear ? "long" : "short",
    day: "numeric",
    year: includeYear ? "numeric" : undefined,
  }).format(date);
}
