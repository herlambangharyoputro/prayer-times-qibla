// Peta kecil berpusat di lokasi pengguna dengan garis kiblat. Dimuat hanya atas permintaan,
// karena penyedia peta ikut melihat area yang ditampilkan.
const TILE = 256;
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const [MIN_ZOOM, MAX_ZOOM] = [15, 19];

// Posisi titik dalam piksel dunia Web Mercator.
export function project(lat, lon, zoom) {
  const size = TILE * 2 ** zoom;
  const s = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180);
  return { x: ((lon + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
}

export const metersPerPixel = (lat, zoom) => (2 * Math.PI * 6378137 * Math.cos((lat * Math.PI) / 180)) / (TILE * 2 ** zoom);

// Ubin yang menutupi kotak width x height dengan lokasi tepat di tengah.
export function tilesFor(lat, lon, zoom, width, height) {
  const c = project(lat, lon, zoom);
  const [left, top] = [c.x - width / 2, c.y - height / 2];
  const n = 2 ** zoom;
  const tiles = [];
  for (let y = Math.floor(top / TILE); y * TILE < top + height; y++) {
    if (y < 0 || y >= n) continue;
    for (let x = Math.floor(left / TILE); x * TILE < left + width; x++) {
      tiles.push({ url: TILE_URL.replace("{z}", zoom).replace("{x}", ((x % n) + n) % n).replace("{y}", y), left: x * TILE - left, top: y * TILE - top });
    }
  }
  return tiles;
}

const $ = (id) => document.getElementById(id);
let place = null;
let zoom = 18;
let open = false;

function draw() {
  const box = $("map");
  const [width, height] = [box.clientWidth, box.clientHeight];
  if (!open || !place || !width) return;
  const { lat, lon, bearing, accuracy } = place;
  let failed = 0;
  let loaded = 0;
  $("map-error").hidden = true;
  const tiles = tilesFor(lat, lon, zoom, width, height).map((t) => {
    const img = document.createElement("img");
    img.alt = "";
    img.width = img.height = TILE;
    img.referrerPolicy = "strict-origin-when-cross-origin"; // diwajibkan aturan pakai OpenStreetMap
    img.style.transform = `translate(${Math.round(t.left)}px, ${Math.round(t.top)}px)`;
    img.onload = () => loaded++;
    img.onerror = () => {
      failed++;
      if (img.isConnected && failed && !loaded) $("map-error").hidden = false;
    };
    img.src = t.url;
    return img;
  });
  $("map-tiles").replaceChildren(...tiles);

  const [cx, cy] = [width / 2, height / 2];
  const far = Math.hypot(width, height);
  const reach = Math.min(cx, cy) - 26;
  const radius = accuracy ? Math.min(far, accuracy / metersPerPixel(lat, zoom)) : 0;
  $("map-lines").setAttribute("viewBox", `0 0 ${width} ${height}`);
  $("map-lines").innerHTML = `
    <circle class="around" cx="${cx}" cy="${cy}" r="${radius}"/>
    <g transform="rotate(${bearing} ${cx} ${cy})">
      <path class="back" d="M${cx} ${cy}V${cy + far}"/>
      <path class="halo" d="M${cx} ${cy}V${cy - far}"/><path class="line" d="M${cx} ${cy}V${cy - far}"/>
      <path class="tip" d="M${cx} ${cy - reach - 14}l11 20h-22Z"/>
    </g>
    <circle class="me" cx="${cx}" cy="${cy}" r="7"/>`;
  $("zoom-in").disabled = zoom === MAX_ZOOM;
  $("zoom-out").disabled = zoom === MIN_ZOOM;
}

export function setMapPlace(loc, bearing) {
  place = { lat: loc.lat, lon: loc.lon, bearing, accuracy: loc.source === "gps" ? loc.accuracy : 0 };
  $("map-card").hidden = false;
  $("map-hint").textContent =
    loc.source === "gps"
      ? "Cocokkan garis dengan jalan, gang, atau dinding di sekitar Anda."
      : "Titik ini bukan posisi persis Anda. Tekan Perbarui lokasi agar garisnya dimulai dari tempat Anda berdiri.";
  draw();
}

export function initMap() {
  $("map-open").addEventListener("click", () => {
    open = true;
    $("map-intro").hidden = true;
    $("map-view").hidden = false;
    draw();
  });
  const change = (step) => () => {
    zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom + step));
    draw();
  };
  $("zoom-in").addEventListener("click", change(1));
  $("zoom-out").addEventListener("click", change(-1));
  $("map-retry").addEventListener("click", draw);
  let width = 0;
  new ResizeObserver(([entry]) => {
    if (entry.contentRect.width && entry.contentRect.width !== width) draw();
    width = entry.contentRect.width;
  }).observe($("map"));
}
