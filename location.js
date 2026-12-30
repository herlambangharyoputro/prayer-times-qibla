// Sumber lokasi: GPS, kota, atau koordinat manual. Semua tetap di perangkat.
import { nearestCity } from "./cities.js";

export const STORAGE_KEY = "kiblat.location.v1";

const validLat = (v) => Number.isFinite(v) && v >= -90 && v <= 90;
const validLon = (v) => Number.isFinite(v) && v >= -180 && v <= 180;

const number = (n, digits = 0) => n.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });

// "-7,2575; 112,7521 · akurasi ±15 m"
export function formatPosition({ lat, lon, source, accuracy }) {
  const place = `${number(lat, 4)}; ${number(lon, 4)}`;
  if (source !== "gps" || !Number.isFinite(accuracy)) return place;
  return `${place} · akurasi ±${accuracy >= 1000 ? `${number(accuracy / 1000, 1)} km` : `${number(accuracy)} m`}`;
}

export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function nearbyElevation(lat, lon) {
  const { city, km } = nearestCity(lat, lon);
  return km <= 30 ? city.elevation : null;
}

// Koordinat manual: zona waktu mengikuti kota terdekat di Indonesia, selain itu zona HP.
export function manualLocation({ lat, lon }) {
  const { city, km } = nearestCity(lat, lon);
  return {
    source: "manual",
    name: "Koordinat manual",
    lat,
    lon,
    elevation: nearbyElevation(lat, lon),
    tz: km <= 400 ? city.tz : deviceTimeZone(),
  };
}

const GPS_ERRORS = {
  1: "Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di Chrome, atau pilih kota.",
  2: "Lokasi tidak tersedia. Pastikan GPS di HP menyala, atau pilih kota.",
  3: "GPS terlalu lama merespons. Coba di dekat jendela atau di luar ruangan, atau pilih kota.",
};

export class LocationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "LocationError";
    this.code = code;
  }
}

const requestPosition = (geo, options) =>
  new Promise((resolve, reject) => geo.getCurrentPosition(resolve, reject, options));

// Coba akurasi tinggi dulu; bila gagal selain karena izin, coba lokasi jaringan.
export async function getGpsLocation(geo = globalThis.navigator?.geolocation) {
  if (!geo) throw new LocationError(0, "Browser ini tidak mendukung GPS. Pilih kota sebagai gantinya.");
  let pos;
  try {
    pos = await requestPosition(geo, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  } catch (first) {
    if (first.code === 1) throw new LocationError(1, GPS_ERRORS[1]);
    try {
      pos = await requestPosition(geo, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
    } catch (second) {
      throw new LocationError(second.code, GPS_ERRORS[second.code] ?? GPS_ERRORS[2]);
    }
  }
  return {
    source: "gps",
    name: "Lokasi GPS",
    lat: pos.coords.latitude,
    lon: pos.coords.longitude,
    accuracy: pos.coords.accuracy,
    elevation: Number.isFinite(pos.coords.altitude) ? pos.coords.altitude : nearbyElevation(pos.coords.latitude, pos.coords.longitude),
    tz: deviceTimeZone(),
    time: pos.timestamp,
  };
}

// Menerima "-7.2575, 112.7521", "-7,2575; 112,7521", atau "-7.2575 112.7521".
export function parseCoords(text) {
  const s = String(text).trim().replace(/[\u2212\u2013]/g, "-").replace(/°/g, "");
  const num = "([+-]?\\d+(?:\\.\\d+)?)";
  const numComma = "([+-]?\\d+(?:[.,]\\d+)?)";
  const m =
    s.match(new RegExp(`^${num}\\s*,\\s*${num}$`)) ??
    s.match(new RegExp(`^${numComma}\\s*;\\s*${numComma}$`)) ??
    s.match(new RegExp(`^${numComma},?\\s+${numComma}$`));
  if (!m) return null;
  const lat = Number(m[1].replace(",", "."));
  const lon = Number(m[2].replace(",", "."));
  return validLat(lat) && validLon(lon) ? { lat, lon } : null;
}

export function searchCities(cities, query, limit = 6) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts = [];
  const contains = [];
  for (const c of cities) {
    const i = c.name.toLowerCase().indexOf(q);
    if (i === 0) starts.push(c);
    else if (i > 0) contains.push(c);
  }
  return [...starts, ...contains].slice(0, limit);
}

export function saveLocation(loc, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, JSON.stringify(loc));
    return true;
  } catch {
    return false;
  }
}

export function loadLocation(storage) {
  try {
    const loc = JSON.parse((storage ?? globalThis.localStorage).getItem(STORAGE_KEY));
    if (!loc || !validLat(loc.lat) || !validLon(loc.lon)) return null;
    return ["gps", "city", "manual"].includes(loc.source) ? loc : null;
  } catch {
    return null;
  }
}
