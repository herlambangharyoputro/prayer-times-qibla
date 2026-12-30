import { CITIES } from "./cities.js";
import { createSmoother, startCompass } from "./compass.js";
import { magneticDeclination } from "./declination.js";
import { angleDiff, normalize360, qiblaBearing, qiblaDistanceKm } from "./qibla.js";
import { initMap, setMapPlace } from "./map.js";
import { deviceTimeZone, formatPosition, getGpsLocation, loadLocation, manualLocation, parseCoords, saveLocation, searchCities } from "./location.js";
import { initQuran, showQuran } from "./quran-view.js";
import { initOffline } from "./update.js";
import { formatUpdated, initSchedule, setScheduleLocation } from "./schedule.js";

const $ = (id) => document.getElementById(id);
const fmt = (n, digits = 0) =>
  n.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });

// Naik setiap kali pengguna memilih lokasi, agar hasil GPS yang terlambat tidak menimpanya.
let selection = 0;

const ALIGNED_DEG = 3;
const MAX_TILT = 45;
const smoother = createSmoother();
let target = null; // { bearing, declination } untuk lokasi terpilih
let reading = null; // bacaan sensor terakhir, utara magnetik
let compassError = "";
let frame = 0;
let lastTime = 0;
let buzzReady = true; // getar sekali tiap kali arah menjadi pas

function setText(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}

// Chrome berhenti mengirim event saat HP diam, jadi jarum terus dihaluskan di sini sampai tiba.
function draw(now) {
  frame = 0;
  const ready = reading?.heading != null;
  $("dial").classList.toggle("off", !ready);
  $("needle").toggleAttribute("hidden", !target);
  if (target) $("needle").setAttribute("transform", `rotate(${target.bearing} 150 150)`);
  if (!ready) {
    $("turn").classList.remove("ok");
    $("dial").classList.remove("aligned");
    $("warn").hidden = true;
    setText("turn", reading ? "Rebahkan HP" : compassError ? "Kompas tidak aktif" : "Mencari kompas…");
    setText("hint", reading ? "Pegang HP mendatar, layar menghadap ke atas." : compassError);
    return;
  }
  const goal = normalize360(reading.heading + (target?.declination ?? 0));
  const heading = smoother.step(goal, Math.min(100, now - lastTime || 16));
  lastTime = now;
  $("rose").setAttribute("transform", `rotate(${-heading} 150 150)`);

  const turn = target ? angleDiff(heading, target.bearing) : null;
  const tilted = reading.tilt > MAX_TILT;
  const aligned = turn !== null && !tilted && Math.abs(turn) <= ALIGNED_DEG;
  $("turn").classList.toggle("ok", aligned);
  $("dial").classList.toggle("aligned", aligned);
  $("warn").hidden = !reading.disturbed;
  if (aligned && buzzReady && !$("view-kiblat").hidden) {
    buzzReady = false;
    navigator.vibrate?.(70);
  } else if (turn !== null && Math.abs(turn) > ALIGNED_DEG * 2) buzzReady = true;
  if (turn === null) setText("turn", "Tentukan lokasi");
  else if (tilted) setText("turn", "Rebahkan HP");
  else if (aligned) setText("turn", "Menghadap kiblat");
  else setText("turn", `Putar ${fmt(Math.abs(turn))}° ke ${turn > 0 ? "kanan" : "kiri"}`);
  setText("hint", tilted ? "Pegang HP mendatar, layar menghadap ke atas." : `Arah HP ${fmt(Math.round(heading) % 360)}°`);

  if (Math.abs(angleDiff(heading, goal)) > 0.02) schedule();
  else lastTime = 0;
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(draw);
}

async function enableCompass() {
  $("enable").hidden = true;
  await startCompass({
    onReading(r) {
      reading = r;
      compassError = "";
      schedule();
    },
    onUnavailable(reason) {
      compassError =
        reason === "denied"
          ? "Izin sensor ditolak. Izinkan sensor gerakan untuk situs ini di Chrome."
          : reason === "gesture"
          ? "Ketuk tombol di bawah untuk mengaktifkan kompas."
          : "Sensor kompas tidak terbaca. Angka arah di bawah tetap bisa dipakai dengan kompas lain.";
      $("enable").hidden = reason === "nodata";
      schedule();
    },
  });
}

function render(loc) {
  const bearing = qiblaBearing(loc.lat, loc.lon);
  target = { bearing, declination: magneticDeclination(loc.lat, loc.lon) };
  schedule();
  $("bearing").textContent = `${fmt(bearing, 1)}°`;
  $("distance").textContent = `${fmt(qiblaDistanceKm(loc.lat, loc.lon))} km ke Ka'bah`;
  $("place").textContent = loc.name;
  $("detail").textContent = formatPosition(loc);
  setMapPlace(loc, bearing);
  $("updated").textContent = formatUpdated(loc);
  setScheduleLocation(loc);
}

function choose(chosen) {
  const loc = { ...chosen, deviceTz: deviceTimeZone(), savedAt: Date.now() };
  selection++;
  $("status").textContent = "";
  render(loc);
  saveLocation(loc);
}

async function useGps() {
  const ticket = ++selection;
  let done = "";
  $("gps").disabled = true;
  $("gps").textContent = "Mencari lokasi…";
  $("status").textContent = "";
  try {
    const loc = await getGpsLocation();
    if (ticket === selection) {
      choose(loc);
      done = "Lokasi sudah diperbarui";
    }
  } catch (err) {
    if (ticket === selection) $("status").textContent = err.message;
  } finally {
    $("gps").disabled = false;
    $("gps").textContent = done || "Perbarui lokasi";
    if (done) setTimeout(() => $("gps").disabled || ($("gps").textContent = "Perbarui lokasi"), 2500);
  }
}

function showResults() {
  const text = $("query").value;
  const coords = parseCoords(text);
  const options = coords
    ? [manualLocation(coords)]
    : searchCities(CITIES, text).map((c) => ({ source: "city", ...c }));
  $("results").replaceChildren(
    ...options.map((loc) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = coords ? `Pakai koordinat ${fmt(loc.lat, 4)}; ${fmt(loc.lon, 4)}` : loc.name;
      btn.addEventListener("click", () => {
        choose(loc);
        $("query").value = "";
        $("results").replaceChildren();
      });
      li.append(btn);
      return li;
    }),
  );
}

$("gps").addEventListener("click", () => useGps());
$("query").addEventListener("input", showResults);
$("query").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("results").querySelector("button")?.click();
});

const TITLES = { kiblat: "Arah kiblat", jadwal: "Jadwal salat", quran: "Al-Qur'an" };

function showTab() {
  const tab = /^#(kiblat|jadwal|quran)\b/.exec(location.hash)?.[1] ?? "kiblat";
  for (const name of Object.keys(TITLES)) {
    $(`view-${name}`).hidden = name !== tab;
    if (name === tab) $(`tab-${name}`).setAttribute("aria-current", "page");
    else $(`tab-${name}`).removeAttribute("aria-current");
  }
  $("location").hidden = tab === "quran";
  $("title").textContent = TITLES[tab];
  $("title").hidden = tab === "quran" && location.hash.includes("/");
  if (tab === "quran") showQuran(location.hash);
  else scrollTo(0, 0);
}
history.scrollRestoration = "manual";
addEventListener("hashchange", showTab);
initQuran();
showTab();
initSchedule();
initMap();

const saved = loadLocation();
// Lokasi hanya berubah saat pengguna menekan tombol atau memilih kota.
if (saved) render(saved);

$("enable").addEventListener("click", enableCompass);
enableCompass();
initOffline();
