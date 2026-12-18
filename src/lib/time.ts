export const TZ = "America/Los_Angeles";

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(iso: string) {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}

// YYYY-MM-DD for the Berkeley calendar day of a timestamp.
export function laDateKey(date: Date) {
  return date.toLocaleDateString("en-CA", { timeZone: TZ });
}
