// Waktu salat dari posisi matahari (algoritme Meeus/NOAA). Default: kriteria Tarjih Muhammadiyah.
export const MUHAMMADIYAH = Object.freeze({
  fajr: 18, // Munas Tarjih XXXI: matahari -18 derajat
  isha: 18,
  dhuha: 4.75,
  shadow: 1, // Asar: bayangan = tinggi benda + bayangan zawal
  ihtiyat: 1, // menit, lalu dibulatkan ke atas; cocok dengan jadwal resmi Majelis Tarjih
  sunriseMargin: 2, // menit, Terbit dimajukan lalu dibulatkan ke bawah
  imsak: 10, // menit sebelum Subuh
});

// Ketinggian matahari (derajat, positif = di bawah ufuk) saat terbit/magrib: refraksi + semidiameter
// + kerendahan ufuk. Minimal 1 derajat, sesuai kriteria Tarjih untuk dataran rendah.
export const horizonDip = (elevation) =>
  Math.max(1, 0.8333 + 0.0293 * Math.sqrt(Math.max(0, Math.min(3000, elevation ?? 0))));

export const PRAYERS = ["imsak", "subuh", "terbit", "duha", "zuhur", "asar", "magrib", "isya"];

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const MIN = 60000;
const DAY = 86400000;

// Deklinasi (derajat) dan perata waktu (menit) pada saat ms (epoch UTC).
export function sunPosition(ms) {
  const T = (ms / DAY + 2440587.5 + 0.0008 - 2451545) / 36525; // 0.0008 hari = delta T
  const L = 280.46646 + T * (36000.76983 + T * 0.0003032);
  const M = rad(357.52911 + T * (35999.05029 - 0.0001537 * T));
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C =
    Math.sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * M) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * M) * 0.000289;
  const om = rad(125.04 - 1934.136 * T);
  const lambda = rad(L + C - 0.00569 - 0.00478 * Math.sin(om));
  const eps = rad(23.439291 - T * 0.0130042 + 0.00256 * Math.cos(om));
  const decl = deg(Math.asin(Math.sin(eps) * Math.sin(lambda)));
  const y = Math.tan(eps / 2) ** 2;
  const L0 = rad(L);
  const eot =
    4 *
    deg(
      y * Math.sin(2 * L0) -
        2 * e * Math.sin(M) +
        4 * e * y * Math.sin(M) * Math.cos(2 * L0) -
        0.5 * y * y * Math.sin(4 * L0) -
        1.25 * e * e * Math.sin(2 * M),
    );
  return { decl, eot };
}

// Waktu mentah (epoch ms, tanpa ihtiyat dan pembulatan) untuk tanggal sipil {y, m, d} di bujur lon.
export function rawTimes({ y, m, d }, lat, lon, { elevation = 0, method = MUHAMMADIYAH } = {}) {
  const horizon = horizonDip(elevation);
  const noonGuess = Date.UTC(y, m - 1, d, 12) - lon * 4 * MIN;
  let transit = noonGuess;
  for (let i = 0; i < 3; i++) transit = noonGuess - sunPosition(transit).eot * MIN;

  // side -1 = pagi, 1 = sore. altitude boleh fungsi dari deklinasi.
  const at = (altitude, side) => {
    let t = transit + side * 5 * 60 * MIN;
    for (let i = 0; i < 6; i++) {
      const { decl, eot } = sunPosition(t);
      const h = typeof altitude === "function" ? altitude(decl) : altitude;
      const cosH =
        (Math.sin(rad(h)) - Math.sin(rad(lat)) * Math.sin(rad(decl))) / (Math.cos(rad(lat)) * Math.cos(rad(decl)));
      if (Math.abs(cosH) > 1) return null; // matahari tidak mencapai ketinggian itu
      t = noonGuess - eot * MIN + side * deg(Math.acos(cosH)) * 4 * MIN;
    }
    return t;
  };
  const asr = (decl) => deg(Math.atan(1 / (method.shadow + Math.tan(rad(Math.abs(lat - decl))))));
  return {
    subuh: at(-method.fajr, -1),
    terbit: at(-horizon, -1),
    duha: at(method.dhuha, -1),
    zuhur: transit,
    asar: at(asr, 1),
    magrib: at(-horizon, 1),
    isya: at(-method.isha, 1),
  };
}

// Jadwal siap tampil: epoch ms tepat di menit, atau null bila tidak terjadi (lintang tinggi).
export function prayerTimes(date, { lat, lon, elevation }, method = MUHAMMADIYAH) {
  const raw = rawTimes(date, lat, lon, { elevation, method });
  const out = {};
  for (const [name, t] of Object.entries(raw)) {
    if (t === null) out[name] = null;
    else if (name === "terbit") out[name] = Math.floor(t / MIN - method.sunriseMargin) * MIN;
    else out[name] = Math.ceil(t / MIN + method.ihtiyat) * MIN;
  }
  out.imsak = out.subuh === null ? null : out.subuh - method.imsak * MIN;
  return out;
}

export function civilDate(ms, tz) {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(ms)
    .split("-")
    .map(Number);
  return { y, m, d };
}

export const formatTime = (ms, tz) =>
  ms === null ? "–" : new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(ms);

export const FARDU = ["subuh", "zuhur", "asar", "magrib", "isya"];

// Salat wajib berikutnya sesudah now (epoch ms); setelah Isya berpindah ke Subuh esok hari.
export function nextPrayer(now, loc, tz) {
  const { y, m, d } = civilDate(now, tz);
  for (let i = 0; i < 2; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i));
    const times = prayerTimes({ y: day.getUTCFullYear(), m: day.getUTCMonth() + 1, d: day.getUTCDate() }, loc);
    for (const name of FARDU) if (times[name] !== null && times[name] > now) return { name, time: times[name], tomorrow: i === 1 };
  }
  return null;
}

export function formatCountdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return m ? `${h} jam ${m} menit lagi` : `${h} jam lagi`;
  return m ? `${m} menit ${s % 60} detik lagi` : `${s} detik lagi`;
}
