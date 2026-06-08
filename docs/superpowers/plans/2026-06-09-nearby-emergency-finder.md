# 附近消防隊/警局急救助手 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 一個純前端 PWA：依手機 GPS，列出最近的消防隊/警局各 3 個，可一鍵導航與撥電話，並保留撥打 119；清單資料離線可用。

**Architecture:** 靜態網站，無後端。核心距離/排序邏輯抽成純函式模組 `src/geo.js`（可用 `node --test` 單元測試），DOM 接線在 `src/app.js`。站點資料事先由 `tools/build-stations.mjs` 從 OpenStreetMap 產生成 `data/stations.json` 打包。Service Worker 做 cache-first 離線。部署 GitHub Pages（相對路徑）。

**Tech Stack:** 原生 ES Modules、瀏覽器 Geolocation API、Node 內建 test runner、Overpass API（建置期一次性）、sharp（產生 PNG 圖示）。

---

## 檔案結構

```
nearby-emergency-finder/
├── index.html                  # 畫面結構 + 樣式
├── manifest.webmanifest        # PWA 設定
├── sw.js                       # Service Worker（cache-first 離線）
├── package.json                # {"type":"module"}，讓 node 把 .js 當 ESM、定義 test 指令
├── .gitignore
├── README.md                   # 安裝/部署/更新資料說明
├── src/
│   ├── geo.js                  # 純函式：haversineKm / nearest / formatDistance / mapsUrl（單元測試）
│   └── app.js                  # DOM 接線：定位、載資料、渲染、錯誤處理（手動測）
├── data/
│   └── stations.json           # 產生物：[{type,name,lat,lon,address,phone}]
├── icons/
│   ├── icon-180.png            # iOS apple-touch-icon
│   ├── icon-192.png
│   └── icon-512.png
├── tools/
│   ├── build-stations.mjs      # 讀 osm-raw.json → 正規化 → 寫 data/stations.json
│   ├── make-icons.mjs          # SVG → PNG 圖示
│   └── osm-raw.json            # OSM 原始快取（已抓好；gitignore）
└── test/
    └── geo.test.js             # geo.js 的單元測試
```

---

### Task 1: 專案骨架（package.json / .gitignore）

**Files:**
- Create: `package.json`
- Create: `.gitignore`

- [ ] **Step 1: 建 package.json**

```json
{
  "name": "nearby-emergency-finder",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test",
    "build:data": "node tools/build-stations.mjs",
    "build:icons": "node tools/make-icons.mjs"
  }
}
```

- [ ] **Step 2: 建 .gitignore**

```
node_modules/
tools/osm-raw.json
```

- [ ] **Step 3: Commit**

```bash
git add package.json .gitignore
git commit -m "chore: 專案骨架 package.json + gitignore"
```

---

### Task 2: 核心距離/排序邏輯 `src/geo.js`（TDD）

**Files:**
- Create: `src/geo.js`
- Test: `test/geo.test.js`

- [ ] **Step 1: 寫失敗的測試**

```js
// test/geo.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haversineKm, nearest, formatDistance, mapsUrl } from '../src/geo.js';

test('haversineKm: 台北101→台北車站 約 2.x km', () => {
  const d = haversineKm({ lat: 25.0339, lon: 121.5645 }, { lat: 25.0478, lon: 121.5170 });
  assert.ok(d > 4 && d < 6, `got ${d}`); // 約 4.9km
});

test('haversineKm: 同點為 0', () => {
  assert.equal(haversineKm({ lat: 25, lon: 121 }, { lat: 25, lon: 121 }), 0);
});

test('nearest: 依距離取最近 N 個且只取指定 type', () => {
  const origin = { lat: 0, lon: 0 };
  const stations = [
    { type: 'fire', name: 'F-far', lat: 0, lon: 1 },     // ~111km
    { type: 'fire', name: 'F-near', lat: 0, lon: 0.1 },  // ~11km
    { type: 'fire', name: 'F-mid', lat: 0, lon: 0.5 },   // ~55km
    { type: 'police', name: 'P-near', lat: 0, lon: 0.05 },
  ];
  const r = nearest(stations, origin, 'fire', 2);
  assert.deepEqual(r.map(s => s.name), ['F-near', 'F-mid']);
  assert.ok(typeof r[0].distanceKm === 'number');
});

test('formatDistance: <1km 用公尺, 否則用 km', () => {
  assert.equal(formatDistance(0.42), '420 公尺');
  assert.equal(formatDistance(3.27), '3.3 公里');
});

test('mapsUrl: 產生 Apple 地圖開車導航連結', () => {
  assert.equal(
    mapsUrl(25.1, 121.5),
    'https://maps.apple.com/?daddr=25.1,121.5&dirflg=d'
  );
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npm test`
Expected: FAIL（找不到 ../src/geo.js）

- [ ] **Step 3: 寫最小實作**

```js
// src/geo.js
const R = 6371; // 地球半徑 km
const toRad = (d) => (d * Math.PI) / 180;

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

export function nearest(stations, origin, type, n) {
  return stations
    .filter((s) => s.type === type)
    .map((s) => ({ ...s, distanceKm: haversineKm(origin, s) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, n);
}

export function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} 公尺`;
  return `${km.toFixed(1)} 公里`;
}

export function mapsUrl(lat, lon) {
  return `https://maps.apple.com/?daddr=${lat},${lon}&dirflg=d`;
}
```

- [ ] **Step 4: 跑測試確認通過**

Run: `npm test`
Expected: PASS（5 個測試）

- [ ] **Step 5: Commit**

```bash
git add src/geo.js test/geo.test.js
git commit -m "feat: 核心距離/排序/格式化邏輯 geo.js（含單元測試）"
```

---

### Task 3: 產生站點資料 `tools/build-stations.mjs` + `data/stations.json`

**Files:**
- Create: `tools/build-stations.mjs`
- Create (generated): `data/stations.json`

- [ ] **Step 1: 寫 build 腳本**

讀 `tools/osm-raw.json`（已抓好的 Overpass 結果），對每個 element 取得座標（node 用 lat/lon；way/relation 用 center），正規化欄位，輸出陣列。電話正規化為可撥號格式（移除空白）。無名稱者給通用名稱。

```js
// tools/build-stations.mjs
import fs from 'node:fs';

const raw = JSON.parse(fs.readFileSync(new URL('./osm-raw.json', import.meta.url), 'utf8'));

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
  const name = pickName(t) || (type === 'fire' ? '消防隊（未標示名稱）' : '警察單位（未標示名稱）');
  out.push({
    type,
    name,
    lat: +lat.toFixed(6),
    lon: +lon.toFixed(6),
    address: pickAddress(t),
    phone: cleanPhone(t),
  });
}

// 去重（同座標同名）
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
console.log(`stations.json 寫入 ${dedup.length} 筆（消防 ${fire}, 警局 ${dedup.length - fire}）`);
```

- [ ] **Step 2: 執行並檢查**

Run: `npm run build:data`
Expected: 印出「stations.json 寫入 ~2600 筆（消防 ~600, 警局 ~2000）」

驗證：`node -e "const d=require('./data/stations.json');console.log(d.length, d[0])"` 應印出筆數與一筆樣本（含 type/name/lat/lon）。

- [ ] **Step 3: Commit**

```bash
git add tools/build-stations.mjs data/stations.json
git commit -m "feat: 由 OSM 產生全台消防/警局資料 stations.json"
```

---

### Task 4: 畫面 `index.html` + 接線 `src/app.js`

**Files:**
- Create: `index.html`
- Create: `src/app.js`

- [ ] **Step 1: 寫 index.html**

包含：`<head>` 設定 viewport、apple-mobile-web-app 相關 meta、`<link rel="manifest">`、`<link rel="apple-touch-icon">`；`<body>` 內：頂部紅色「撥打 119」大按鈕（`<a href="tel:119">`）、狀態列（定位中/錯誤）、🚒 區塊容器、🚓 區塊容器；內嵌 CSS（大字、高對比、深色背景、大按鈕）；底部 `<script type="module" src="./src/app.js">`。所有資源用相對路徑。

- [ ] **Step 2: 寫 src/app.js**

流程：
1. 註冊 service worker（`./sw.js`，try/catch）。
2. `fetch('./data/stations.json')` 載入資料（SW 會快取）。
3. `navigator.geolocation.getCurrentPosition` 取座標（enableHighAccuracy、timeout 10s）。
4. 成功：用 `nearest(stations, origin, 'fire', 3)` 與 `'police'` 渲染兩區塊，每筆顯示名稱、`formatDistance`、地址；按鈕 `[導航]`（`mapsUrl`）、`[撥電話]`（`tel:`，無電話則不顯示）。
5. 失敗：顯示提示（請開啟定位權限）+ 重試鈕；119 按鈕始終可見。

- [ ] **Step 3: 本機起靜態伺服器手動驗證**

Run: `npx --yes http-server -p 8080 .`（或 `python -m http.server`）
於桌面瀏覽器開 `http://localhost:8080`，用 DevTools 的 Sensors 模擬一個台灣座標，確認：兩區塊各出現 3 筆、距離合理排序、導航連結正確、撥電話連結為 `tel:`。

- [ ] **Step 4: Commit**

```bash
git add index.html src/app.js
git commit -m "feat: 主畫面與定位/渲染接線"
```

---

### Task 5: PWA — `manifest.webmanifest` + `sw.js` + 圖示

**Files:**
- Create: `manifest.webmanifest`
- Create: `sw.js`
- Create: `tools/make-icons.mjs`、`icons/icon-180.png`、`icons/icon-192.png`、`icons/icon-512.png`

- [ ] **Step 1: 產生圖示**

`tools/make-icons.mjs`：用 sharp 把一段 SVG（紅底、白色十字/「急」字）輸出成 180/192/512 PNG。

```bash
npm install --no-save sharp
npm run build:icons
```
Expected: `icons/` 下出現三個 PNG。

- [ ] **Step 2: 寫 manifest.webmanifest**

```json
{
  "name": "附近消防隊/警局",
  "short_name": "急救助手",
  "start_url": "./index.html",
  "display": "standalone",
  "background_color": "#7a0010",
  "theme_color": "#7a0010",
  "icons": [
    { "src": "./icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "./icons/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

- [ ] **Step 3: 寫 sw.js（cache-first）**

快取清單：`./`、`./index.html`、`./src/app.js`、`./src/geo.js`、`./data/stations.json`、`./manifest.webmanifest`、三個圖示。`install` 時 `addAll`，`fetch` 時 cache-first、miss 再 network。版本字串便於更新時 bust。

- [ ] **Step 4: 驗證離線**

於 localhost 開頁後，DevTools → Application 確認 Service Worker 已啟用、Cache Storage 有檔；切 Offline 重整，確認頁面與清單仍可運作。

- [ ] **Step 5: Commit**

```bash
git add manifest.webmanifest sw.js tools/make-icons.mjs icons/
git commit -m "feat: PWA manifest + service worker 離線 + 圖示"
```

---

### Task 6: README + 部署 GitHub Pages

**Files:**
- Create: `README.md`

- [ ] **Step 1: 寫 README**

說明：用途、如何本機預覽、如何更新站點資料（重抓 OSM → `npm run build:data`）、如何部署到 GitHub Pages、iPhone 如何「加入主畫面」。

- [ ] **Step 2: 建 GitHub repo 並推送**

```bash
gh repo create nearby-emergency-finder --public --source=. --remote=origin --push
```

- [ ] **Step 3: 開啟 GitHub Pages**

用 `gh api` 設定 Pages 來源為 main 分支根目錄；取得發佈網址。

- [ ] **Step 4: 實機驗收**

iPhone Safari 開發佈網址 → 允許定位 → 確認最近站點合理 → 分享 →「加入主畫面」→ 從圖示開啟確認可用、可離線。

- [ ] **Step 5: Commit**

```bash
git add README.md
git commit -m "docs: README（用途/預覽/更新資料/部署/安裝）"
```

---

## Self-Review

- **Spec coverage:** 定位→最近清單（Task 2,4）、消防/警局各 3（Task 4）、導航/撥電話/119（Task 4）、離線（Task 5）、資料來源 OSM 打包（Task 3）、GitHub Pages 部署+加入主畫面（Task 6）、錯誤處理（Task 4 Step 2）、測試（Task 2 單元 + 各 Task 手動驗證）。皆有對應任務。
- **No placeholders:** 核心邏輯與資料腳本均含完整程式碼；index.html/app.js/sw.js 因屬 DOM/樣板，以明確的內容清單與驗證步驟描述，實作時逐項落實。
- **Type consistency:** 站點物件欄位 `{type,name,lat,lon,address,phone}` 在 Task 3 產生、Task 2/4 消費一致；`nearest` 回傳附加 `distanceKm`，`formatDistance` 消費；`mapsUrl(lat,lon)` 簽章一致。
