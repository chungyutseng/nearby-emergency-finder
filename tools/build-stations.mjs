// 讀 tools/osm-raw.json（Overpass 抓回的全台消防/警局原始資料），
// 正規化成精簡的 data/stations.json：[{type,name,lat,lon,address,phone}]
//
// 重抓資料的方式見 README（curl Overpass → 覆寫 osm-raw.json → 重跑本腳本）。
import fs from 'node:fs';

const raw = JSON.parse(
  fs.readFileSync(new URL('./osm-raw.json', import.meta.url), 'utf8')
);

const pickName = (t) =>
  t.name || t['name:zh'] || t.official_name || t.alt_name || null;

const pickAddress = (t) =>
  t['addr:full'] ||
  [t['addr:city'], t['addr:district'], t['addr:street'], t['addr:housenumber']]
    .filter(Boolean)
    .join('') ||
  '';

const cleanPhone = (t) => {
  const p = t.phone || t['contact:phone'] || '';
  return p.replace(/[^0-9+]/g, '');
};

const out = [];
for (const e of raw.elements) {
  const t = e.tags || {};
  if (t.amenity !== 'fire_station' && t.amenity !== 'police') continue;
  const lat = e.lat ?? e.center?.lat;
  const lon = e.lon ?? e.center?.lon;
  if (typeof lat !== 'number' || typeof lon !== 'number') continue;
  const type = t.amenity === 'fire_station' ? 'fire' : 'police';
  const name =
    pickName(t) ||
    (type === 'fire' ? '消防隊（未標示名稱）' : '警察單位（未標示名稱）');
  out.push({
    type,
    name,
    lat: +lat.toFixed(6),
    lon: +lon.toFixed(6),
    address: pickAddress(t),
    phone: cleanPhone(t),
  });
}

// 去重（同 type + 同名 + 同座標）
const seen = new Set();
const dedup = out.filter((s) => {
  const k = `${s.type}|${s.name}|${s.lat}|${s.lon}`;
  if (seen.has(k)) return false;
  seen.add(k);
  return true;
});

fs.mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
fs.writeFileSync(
  new URL('../data/stations.json', import.meta.url),
  JSON.stringify(dedup)
);

const fire = dedup.filter((s) => s.type === 'fire').length;
console.log(
  `stations.json 寫入 ${dedup.length} 筆（消防 ${fire}, 警局 ${dedup.length - fire}）`
);
