// 產生 PWA / iOS 圖示：紅底白色醫療十字（小尺寸也清楚易辨）。
// 需要 sharp： npm install --no-save sharp
import fs from 'node:fs';
import sharp from 'sharp';

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#c0111d"/>
  <rect x="222" y="86" width="68" height="340" rx="16" fill="#ffffff"/>
  <rect x="86" y="222" width="340" height="68" rx="16" fill="#ffffff"/>
</svg>`;

const outDir = new URL('../icons/', import.meta.url);
fs.mkdirSync(outDir, { recursive: true });

const sizes = [180, 192, 512];
for (const size of sizes) {
  const file = new URL(`./icon-${size}.png`, outDir);
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(file.pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  console.log(`icon-${size}.png`);
}
console.log('圖示產生完成');
