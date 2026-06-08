# 附近消防隊／警局急救助手

依手機 GPS 定位，一鍵列出**最近的消防隊與警局／派出所各 3 個**，可直接導航或撥電話，並保留明顯的「撥打 119」按鈕。純前端網頁（PWA），可離線顯示清單。

> ⚠️ 情況危急時請**優先撥打 119**叫救護車——通常比自己開車更快也更安全。本工具用於「已在路上、想就近找消防隊／警局協助」的情境。

## 功能

- 取得目前定位，依直線距離列出最近的消防隊 3 個、警局／派出所 3 個
- 每筆可一鍵 **導航**（開 Apple 地圖開車路線）與 **撥電話**（若該單位有電話）
- 頂部固定的紅色 **撥打 119** 按鈕
- 站點資料事先打包，**清單離線可用**（第一次有網路開過一次後）
- 加入 iPhone 主畫面後，像一個獨立 App 一點即開

## 本機預覽

需要用 HTTPS 或 localhost 才能取用定位。最簡單：

```bash
npx http-server -c-1 .
# 開 http://localhost:8080
```

桌面瀏覽器測試定位：開 DevTools → Sensors，設一個台灣座標再重整。

## 更新站點資料

資料來自 OpenStreetMap（消防 `amenity=fire_station`、警局 `amenity=police`）。站點很少搬家，偶爾更新即可：

```bash
# 1. 重抓全台（含外島）原始資料
curl -G "https://overpass-api.de/api/interpreter" \
  -A "nearby-emergency-finder/1.0" \
  --data-urlencode 'data=[out:json][timeout:150];(node["amenity"="fire_station"](21.5,118.1,26.4,122.1);way["amenity"="fire_station"](21.5,118.1,26.4,122.1);relation["amenity"="fire_station"](21.5,118.1,26.4,122.1);node["amenity"="police"](21.5,118.1,26.4,122.1);way["amenity"="police"](21.5,118.1,26.4,122.1);relation["amenity"="police"](21.5,118.1,26.4,122.1););out center tags;' \
  -o tools/osm-raw.json

# 2. 轉成精簡的 data/stations.json
npm run build:data
```

## 部署（GitHub Pages）

推上 GitHub 後，到 repo 的 **Settings → Pages**，Source 選 `main` 分支、根目錄 `/`，等發佈完成取得網址。所有資源皆相對路徑，可直接放在 `/<repo>/` 子目錄下運作。

## 在 iPhone 安裝

1. Safari 開啟發佈網址
2. 第一次允許「取用位置」
3. 點底部「分享」→「**加入主畫面**」
4. 之後從主畫面圖示開啟，一點即看到最近站點

## 專案結構

```
index.html              畫面 + 樣式
src/geo.js              距離/排序/格式化（純函式，有單元測試）
src/app.js              定位 / 載資料 / 渲染 / 錯誤處理
data/stations.json      打包好的全台站點資料（由 OSM 產生）
sw.js                   Service Worker（離線快取）
manifest.webmanifest    PWA 設定
icons/                  圖示
tools/build-stations.mjs  OSM 原始資料 → stations.json
tools/make-icons.mjs      產生 PNG 圖示
test/geo.test.js        單元測試（npm test）
```

## 開發

```bash
npm test            # 跑 geo.js 單元測試
npm run build:data  # 由 tools/osm-raw.json 重建 stations.json
npm run build:icons # 重新產生圖示（需 npm i sharp）
```

資料授權：© OpenStreetMap 貢獻者，ODbL。
