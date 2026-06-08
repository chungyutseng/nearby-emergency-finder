// 接線：註冊 SW → 載入站點資料 → 取定位 → 渲染最近的消防隊/警局。
import { nearest, formatDistance, mapsUrl } from './geo.js';

const N = 3; // 每類顯示幾個

const statusEl = document.getElementById('status');
const statusText = document.getElementById('status-text');
const fireSection = document.getElementById('fire-section');
const policeSection = document.getElementById('police-section');
const fireList = document.getElementById('fire-list');
const policeList = document.getElementById('police-list');

let stations = null; // 快取，重試定位時免重載

// --- Service Worker（離線快取）---
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    /* 離線快取失敗不影響主功能 */
  });
}

// --- 狀態列 ---
function showLoading(text) {
  statusEl.className = 'status';
  statusEl.innerHTML = `<span class="spinner"></span><span id="status-text"></span>`;
  statusEl.querySelector('#status-text').textContent = text;
}

function showError(text) {
  statusEl.className = 'status error';
  statusEl.innerHTML =
    `<span>⚠️</span><span id="status-text"></span>` +
    `<button class="retry" id="retry">重試</button>`;
  statusEl.querySelector('#status-text').textContent = text;
  document.getElementById('retry').addEventListener('click', locate);
}

function hideStatus() {
  statusEl.hidden = true;
}

// --- 渲染 ---
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

function cardHtml(s) {
  const addr = s.address
    ? `<div class="addr">${escapeHtml(s.address)}</div>`
    : '';
  const tel = s.phone
    ? `<a class="btn tel" href="tel:${escapeHtml(s.phone)}">📞 撥電話</a>`
    : '';
  return `
    <div class="card">
      <div class="head">
        <div class="name">${escapeHtml(s.name)}</div>
        <div class="dist">${formatDistance(s.distanceKm)}</div>
      </div>
      ${addr}
      <div class="actions">
        <a class="btn nav" href="${mapsUrl(s.lat, s.lon)}">🧭 導航</a>
        ${tel}
      </div>
    </div>`;
}

function renderList(container, items) {
  if (!items.length) {
    container.innerHTML = `<div class="empty">附近找不到資料</div>`;
    return;
  }
  container.innerHTML = items.map(cardHtml).join('');
}

function render(origin) {
  renderList(fireList, nearest(stations, origin, 'fire', N));
  renderList(policeList, nearest(stations, origin, 'police', N));
  fireSection.hidden = false;
  policeSection.hidden = false;
  hideStatus();
}

// --- 載入資料 ---
async function loadStations() {
  if (stations) return stations;
  const res = await fetch('./data/stations.json');
  if (!res.ok) throw new Error('stations load failed');
  stations = await res.json();
  return stations;
}

// --- 取定位並渲染 ---
function locate() {
  statusEl.hidden = false;
  showLoading('定位中…請允許取用位置');

  if (!('geolocation' in navigator)) {
    showError('此裝置不支援定位。請直接撥打 119。');
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        await loadStations();
        render({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      } catch {
        showError('資料載入失敗，請連網後重試。緊急請撥 119。');
      }
    },
    (err) => {
      const msg =
        err.code === err.PERMISSION_DENIED
          ? '未取得定位權限。請到 設定 → Safari/隱私 開啟定位後重試。'
          : '無法取得目前位置，請重試。緊急請撥 119。';
      showError(msg);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
  );
}

locate();
