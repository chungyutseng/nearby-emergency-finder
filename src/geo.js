// 純函式：距離計算、最近站點挑選、顯示格式化、地圖連結。
// 同時被瀏覽器 (src/app.js) 與 node 測試 (test/geo.test.js) 使用。

const R = 6371; // 地球半徑 (km)
const toRad = (d) => (d * Math.PI) / 180;

// 兩點間直線(大圓)距離，單位 km
export function haversineKm(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// 從 stations 中，挑出指定 type、離 origin 最近的 n 個，
// 每個附加 distanceKm 欄位。
export function nearest(stations, origin, type, n) {
  return stations
    .filter((s) => s.type === type)
    .map((s) => ({ ...s, distanceKm: haversineKm(origin, s) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, n);
}

// 距離顯示：<1km 用公尺，否則公里(一位小數)
export function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} 公尺`;
  return `${km.toFixed(1)} 公里`;
}

// Apple 地圖開車導航連結（iPhone 會直接開地圖 App）
export function mapsUrl(lat, lon) {
  return `https://maps.apple.com/?daddr=${lat},${lon}&dirflg=d`;
}
