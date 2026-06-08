import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haversineKm, nearest, formatDistance, mapsUrl } from '../src/geo.js';

test('haversineKm: 台北101→台北車站 約 4-6 km', () => {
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
  assert.deepEqual(r.map((s) => s.name), ['F-near', 'F-mid']);
  assert.ok(typeof r[0].distanceKm === 'number');
});

test('formatDistance: <1km 用公尺, 否則用公里', () => {
  assert.equal(formatDistance(0.42), '420 公尺');
  assert.equal(formatDistance(3.27), '3.3 公里');
});

test('mapsUrl: 產生 Apple 地圖開車導航連結', () => {
  assert.equal(mapsUrl(25.1, 121.5), 'https://maps.apple.com/?daddr=25.1,121.5&dirflg=d');
});
