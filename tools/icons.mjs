// Original FilmCarousel darkroom icon: archival paper card + carousel cuts + Leica red dot.
import { deflateSync, crc32 } from 'node:zlib';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}
function roundedRectSDF(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  const ox = Math.max(dx, 0), oy = Math.max(dy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - r;
}
function blend(dst, src, a) {
  const inv = 1 - a;
  return [
    Math.round(dst[0] * inv + src[0] * a),
    Math.round(dst[1] * inv + src[1] * a),
    Math.round(dst[2] * inv + src[2] * a)
  ];
}
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const out = `icons/app-${n}.png`;
  if (existsSync(out) && !process.argv.includes('--force')) continue;
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const row = y * (n * 3 + 1);
    data[row] = 0;
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n;
      const v = (y + 0.5) / n;
      // Subtle darkroom charcoal radial gradient background
      const g = 1 - Math.min(1, Math.hypot(u - 0.5, v - 0.42) * 1.15);
      let rgb = [
        Math.round(16 + 18 * g),
        Math.round(16 + 18 * g),
        Math.round(19 + 21 * g)
      ];

      // Paper-white archival frame card
      const cardD = roundedRectSDF(u, v, 0.5, 0.5, 0.34, 0.31, 0.06);
      if (cardD < 0.015) {
        const a = 1 - smoothstep(-0.004, 0.008, cardD);
        rgb = blend(rgb, [248, 247, 244], a);
      }

      // Inner photo window (twilight dusk horizon gradient)
      const imgD = roundedRectSDF(u, v, 0.5, 0.445, 0.285, 0.195, 0.02);
      if (imgD < 0.012) {
        const t = Math.max(0, Math.min(1, (v - 0.25) / 0.39));
        let scene;
        if (t < 0.55) {
          const s = t / 0.55;
          scene = blend([24, 32, 62], [182, 92, 82], s);
        } else {
          const s = (t - 0.55) / 0.45;
          scene = blend([228, 134, 88], [32, 26, 44], s);
        }
        // Minimal horizon mountain silhouette
        const mtn = 0.51 + Math.sin(u * 14 + 0.4) * 0.025 + Math.cos(u * 23) * 0.012;
        if (v > mtn) scene = [22, 18, 30];

        // Subtle carousel split cut lines inside the photo
        for (const cut of [0.405, 0.595]) {
          if (Math.abs(u - cut) < 0.007 && ((Math.floor(v * 34) % 2) === 0)) {
            scene = blend(scene, [230, 57, 70], 0.9);
          }
        }
        const a = 1 - smoothstep(-0.004, 0.006, imgD);
        rgb = blend(rgb, scene, a);
      }

      // Bottom Leica red dot inside archival mat
      const dotD = Math.hypot(u - 0.255, v - 0.722) - 0.036;
      if (dotD < 0.012) {
        const a = 1 - smoothstep(-0.004, 0.006, dotD);
        rgb = blend(rgb, [230, 57, 70], a);
      }

      // Minimal EXIF text bars on bottom mat
      const bar1 = roundedRectSDF(u, v, 0.42, 0.722, 0.095, 0.014, 0.007);
      if (bar1 < 0.01) {
        rgb = blend(rgb, [40, 40, 46], (1 - smoothstep(-0.004, 0.005, bar1)) * 0.85);
      }
      const bar2 = roundedRectSDF(u, v, 0.675, 0.722, 0.105, 0.011, 0.005);
      if (bar2 < 0.01) {
        rgb = blend(rgb, [110, 110, 120], (1 - smoothstep(-0.004, 0.005, bar2)) * 0.8);
      }

      const p = row + 1 + x * 3;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(out, png);
}
console.log('Generated FilmCarousel icons: 180, 192, 512');
