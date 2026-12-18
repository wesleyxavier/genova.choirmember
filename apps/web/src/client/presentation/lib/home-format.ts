import type { Locale } from "@/client/i18n/types";

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function parseDay(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Today as YYYY-MM-DD in the time zone of the device. */
export function localToday(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** "Domingo, 20 de dezembro" (without the "-feira" suffix of Portuguese weekdays). */
export function formatLongDay(value: Date | string, locale: Locale): string {
  const formatted = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(typeof value === "string" ? parseDay(value) : value);
  return capitalize(formatted.replace("-feira", ""));
}

/** "Dom, 20 dez" */
export function formatShortDay(date: string, locale: Locale): string {
  const parts = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).formatToParts(parseDay(date));
  const get = (type: string) =>
    (parts.find((p) => p.type === type)?.value ?? "").replace(/\.$/, "");
  const weekday = capitalize(get("weekday"));
  return locale === "en-US"
    ? `${weekday}, ${get("month")} ${get("day")}`
    : `${weekday}, ${get("day")} ${get("month")}`;
}

export function formatSongCount(
  count: number,
  labels: { songCountOne: string; songCountOther: string }
): string {
  return (count === 1 ? labels.songCountOne : labels.songCountOther).replace(
    "{count}",
    String(count)
  );
}

export function formatStorageSize(bytes: number, locale: Locale): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const number = new Intl.NumberFormat(locale, {
    maximumFractionDigits: unit < 2 ? 0 : 1,
  }).format(value);
  return `${number} ${units[unit]}`;
}

export function initialsOf(name: string | null | undefined): string | null {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  const letters =
    parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : parts[0].slice(0, 2);
  return letters.toUpperCase();
}
