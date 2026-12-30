// Koordinat pusat kota (perkiraan). Geser 10 km hanya mengubah arah kiblat < 0,1 derajat dari Indonesia.
const ZONES = { WIB: "Asia/Jakarta", WITA: "Asia/Makassar", WIT: "Asia/Jayapura" };

// Nama, lintang, bujur, ketinggian perkiraan (m), zona waktu.
export const CITIES = [
  ["Ambon", -3.6954, 128.1814, 20, "WIT"],
  ["Balikpapan", -1.2654, 116.8312, 30, "WITA"],
  ["Banda Aceh", 5.5483, 95.3238, 5, "WIB"],
  ["Bandar Lampung", -5.4292, 105.261, 100, "WIB"],
  ["Bandung", -6.9175, 107.6191, 768, "WIB"],
  ["Banjarmasin", -3.3186, 114.5944, 5, "WITA"],
  ["Banyuwangi", -8.2192, 114.3691, 15, "WIB"],
  ["Batam", 1.1301, 104.0529, 5, "WIB"],
  ["Bekasi", -6.2383, 106.9756, 19, "WIB"],
  ["Bengkulu", -3.7928, 102.2608, 5, "WIB"],
  ["Bogor", -6.595, 106.8166, 265, "WIB"],
  ["Bondowoso", -7.9135, 113.8215, 258, "WIB"],
  ["Cirebon", -6.732, 108.5523, 5, "WIB"],
  ["Denpasar", -8.6705, 115.2126, 30, "WITA"],
  ["Depok", -6.4025, 106.7942, 65, "WIB"],
  ["Gorontalo", 0.5435, 123.0568, 20, "WITA"],
  ["Gresik", -7.1566, 112.6555, 5, "WIB"],
  ["Jakarta", -6.2088, 106.8456, 5, "WIB"],
  ["Jambi", -1.6101, 103.6131, 5, "WIB"],
  ["Jayapura", -2.5337, 140.7181, 50, "WIT"],
  ["Jember", -8.1845, 113.6681, 89, "WIB"],
  ["Kediri", -7.848, 112.0178, 67, "WIB"],
  ["Kendari", -3.9985, 122.513, 10, "WITA"],
  ["Kupang", -10.1772, 123.607, 60, "WITA"],
  ["Madiun", -7.6298, 111.5239, 63, "WIB"],
  ["Makassar", -5.1477, 119.4327, 5, "WITA"],
  ["Malang", -7.9666, 112.6326, 445, "WIB"],
  ["Mamuju", -2.6748, 118.8885, 5, "WITA"],
  ["Manado", 1.4748, 124.8421, 20, "WITA"],
  ["Manokwari", -0.8615, 134.062, 5, "WIT"],
  ["Mataram", -8.5833, 116.1167, 20, "WITA"],
  ["Medan", 3.5952, 98.6722, 25, "WIB"],
  ["Mojokerto", -7.4722, 112.4336, 22, "WIB"],
  ["Padang", -0.9471, 100.4172, 10, "WIB"],
  ["Palangka Raya", -2.2161, 113.914, 25, "WIB"],
  ["Palembang", -2.9761, 104.7754, 5, "WIB"],
  ["Palu", -0.9003, 119.878, 20, "WITA"],
  ["Pangkal Pinang", -2.1316, 106.1169, 5, "WIB"],
  ["Pasuruan", -7.6453, 112.9075, 5, "WIB"],
  ["Pekanbaru", 0.5071, 101.4478, 5, "WIB"],
  ["Pontianak", -0.0263, 109.3425, 5, "WIB"],
  ["Probolinggo", -7.7543, 113.2159, 10, "WIB"],
  ["Samarinda", -0.5022, 117.1536, 5, "WITA"],
  ["Semarang", -6.9667, 110.4167, 5, "WIB"],
  ["Serang", -6.1104, 106.164, 25, "WIB"],
  ["Sidoarjo", -7.4478, 112.7183, 5, "WIB"],
  ["Situbondo", -7.7063, 114.0095, 10, "WIB"],
  ["Sorong", -0.8762, 131.2558, 5, "WIT"],
  ["Surabaya", -7.2575, 112.7521, 5, "WIB"],
  ["Surakarta (Solo)", -7.5755, 110.8243, 95, "WIB"],
  ["Tangerang", -6.1783, 106.6319, 14, "WIB"],
  ["Tanjung Pinang", 0.9186, 104.4665, 5, "WIB"],
  ["Tanjung Selor", 2.8375, 117.3653, 5, "WITA"],
  ["Tarakan", 3.3274, 117.5785, 20, "WITA"],
  ["Ternate", 0.7893, 127.3839, 5, "WIT"],
  ["Yogyakarta", -7.7956, 110.3695, 114, "WIB"],
].map(([name, lat, lon, elevation, zone]) => Object.freeze({ name, lat, lon, elevation, tz: ZONES[zone] }));

// Kota terdekat dan jaraknya (km, pendekatan datar yang cukup untuk jarak pendek).
export function nearestCity(lat, lon) {
  let best = null;
  for (const city of CITIES) {
    const dx = (((lon - city.lon + 540) % 360) - 180) * Math.cos((lat * Math.PI) / 180);
    const km = Math.hypot(lat - city.lat, dx) * 111.2;
    if (!best || km < best.km) best = { city, km };
  }
  return best;
}
