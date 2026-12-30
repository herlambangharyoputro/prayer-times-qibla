import { deviceTimeZone } from "./location.js";
import { FARDU, PRAYERS, civilDate, formatCountdown, formatTime, nextPrayer, prayerTimes } from "./prayer.js";

const $ = (id) => document.getElementById(id);
const LABELS = { imsak: "Imsak", subuh: "Subuh", terbit: "Terbit", duha: "Duha", zuhur: "Zuhur", asar: "Asar", magrib: "Magrib", isya: "Isya" };
const ZONE_LABELS = { "Asia/Jakarta": "WIB", "Asia/Pontianak": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" };

const iso = ({ y, m, d }) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const parseIso = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
};
const shift = ({ y, m, d }, days) => {
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};

let loc = null;
let picked = null; // null = selalu mengikuti hari ini
let drawn = ""; // kunci isi tabel terakhir, agar tidak digambar ulang tiap detik

const zone = () => loc.tz ?? deviceTimeZone();

function setText(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}

// "Lokasi diperbarui hari ini, 10.05"; kosong untuk lokasi lama yang belum punya catatan waktu.
export function formatUpdated({ savedAt, time }, now = Date.now()) {
  const at = savedAt ?? time;
  if (!at) return "";
  const tz = deviceTimeZone();
  const dayOf = (ms) => {
    const { y, m, d } = civilDate(ms, tz);
    return Date.UTC(y, m - 1, d) / 86400000;
  };
  const days = dayOf(now) - dayOf(at);
  const clock = new Date(at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  if (days === 0) return `Lokasi diperbarui hari ini, ${clock}`;
  if (days === 1) return `Lokasi diperbarui kemarin, ${clock}`;
  const date = new Date(at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  return `Lokasi diperbarui ${date}, ${clock}${days > 1 ? ` (${days} hari lalu)` : ""}`;
}

function tick() {
  if (!loc) return;
  const now = Date.now();
  const tz = zone();
  const today = civilDate(now, tz);
  const date = picked ?? today;
  const isToday = iso(date) === iso(today);
  const next = nextPrayer(now, loc, tz);

  setText("next-name", next ? `${LABELS[next.name]} ${formatTime(next.time, tz)}` : "–");
  setText("next-count", next ? formatCountdown(next.time - now) + (next.tomorrow ? " (besok)" : "") : "");
  setText("next-place", `${loc.name} · ${ZONE_LABELS[tz] ?? tz}`);
  setText("next-updated", formatUpdated(loc, now));
  $("zone-note").hidden = !loc.deviceTz || loc.deviceTz === deviceTimeZone();

  const highlight = isToday && next && !next.tomorrow ? next.name : "";
  const key = [iso(date), loc.lat, loc.lon, tz, highlight, isToday].join("|");
  if (key === drawn) return;
  drawn = key;
  $("date").value = iso(date);
  $("today").hidden = isToday;
  setText(
    "date-label",
    new Date(Date.UTC(date.y, date.m - 1, date.d)).toLocaleDateString("id-ID", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  );
  const times = prayerTimes(date, loc);
  $("times").replaceChildren(
    ...PRAYERS.map((name) => {
      const tr = document.createElement("tr");
      tr.className = [FARDU.includes(name) ? "" : "minor", name === highlight ? "next" : ""].join(" ").trim();
      if (name === highlight) tr.setAttribute("aria-current", "true");
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = LABELS[name];
      const td = document.createElement("td");
      td.textContent = formatTime(times[name], tz);
      tr.append(th, td);
      return tr;
    }),
  );
}

function pick(date) {
  picked = date && iso(date) !== iso(civilDate(Date.now(), zone())) ? date : null;
  drawn = "";
  tick();
}

export function setScheduleLocation(next) {
  loc = next;
  $("schedule-empty").hidden = true;
  $("schedule-body").hidden = false;
  tick();
}

export function initSchedule() {
  $("prev").addEventListener("click", () => pick(shift(picked ?? civilDate(Date.now(), zone()), -1)));
  $("next").addEventListener("click", () => pick(shift(picked ?? civilDate(Date.now(), zone()), 1)));
  $("today").addEventListener("click", () => pick(null));
  $("date").addEventListener("change", () => pick($("date").value ? parseIso($("date").value) : null));
  setInterval(() => document.hidden || tick(), 1000);
  document.addEventListener("visibilitychange", () => document.hidden || tick());
}
