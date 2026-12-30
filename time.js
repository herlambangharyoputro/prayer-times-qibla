import { deviceTimeZone } from "./location.js";
import { civilDate } from "./prayer.js";

// "hari ini, 10.05", "kemarin, 04.35", atau "30 Des 2026, 10.06 (4 hari lalu)".
export function formatWhen(at, now = Date.now()) {
  const tz = deviceTimeZone();
  const dayOf = (ms) => {
    const { y, m, d } = civilDate(ms, tz);
    return Date.UTC(y, m - 1, d) / 86400000;
  };
  const days = dayOf(now) - dayOf(at);
  const clock = new Date(at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  if (days === 0) return `hari ini, ${clock}`;
  if (days === 1) return `kemarin, ${clock}`;
  const date = new Date(at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  return `${date}, ${clock}${days > 1 ? ` (${days} hari lalu)` : ""}`;
}
