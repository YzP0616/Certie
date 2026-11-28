// Generates crisp RGBA PNG icons (16x16, 32x32, 48x48, 128x128) for the Certie Chrome Extension
// using pure Node.js zlib (no native/external graphics dependencies required).

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUTPUT_DIR = path.resolve('extension/public/icons');
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter type 0
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function blendPixel(buf, idx, r, g, b, a) {
  const alpha = Math.max(0, Math.min(1, a));
  const inv = 1 - alpha;
  buf[idx] = Math.round(r * alpha + buf[idx] * inv);
  buf[idx + 1] = Math.round(g * alpha + buf[idx + 1] * inv);
  buf[idx + 2] = Math.round(b * alpha + buf[idx + 2] * inv);
  buf[idx + 3] = Math.round(Math.min(255, buf[idx + 3] + alpha * (255 - buf[idx + 3])));
}

function renderCertieIcon(size) {
  const rgba = Buffer.alloc(size * size * 4, 0);
  const aa = 1.2 / size;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      // Normalized coordinates [0, 1]
      const x = (px + 0.5) / size;
      const y = (py + 0.5) / size;
      const idx = (py * size + px) * 4;

      // Outer rounded square badge (Navy -> Royal Blue gradient)
      const pad = 0.04;
      const radius = 0.22;
      const cx = Math.max(pad + radius, Math.min(1 - pad - radius, x));
      const cy = Math.max(pad + radius, Math.min(1 - pad - radius, y));
      const dOuter = Math.hypot(x - cx, y - cy) - radius;

      if (dOuter < aa) {
        const cover = Math.max(0, Math.min(1, (aa - dOuter) / (2 * aa)));
        // Navy #0F172A to Royal Blue #1D4ED8 diagonal gradient
        const t = (x * 0.45 + y * 0.55);
        const bgR = Math.round(15 + t * (29 - 15));
        const bgG = Math.round(23 + t * (78 - 23));
        const bgB = Math.round(42 + t * (216 - 42));
        blendPixel(rgba, idx, bgR, bgG, bgB, cover);
      }

      // Shield silhouette inside badge
      // Top curve around y=0.20, sides x in [0.22, 0.78], tapering to point (0.50, 0.83)
      const sy = (y - 0.19) / 0.64; // 0 at top of shield, 1 at bottom tip
      let insideShield = false;
      let shieldEdgeDist = 1;

      if (sy >= 0 && sy <= 1.02) {
        const halfWidth =
          sy < 0.45
            ? 0.28 - 0.02 * (sy / 0.45)
            : 0.26 * Math.pow(Math.max(0, 1 - (sy - 0.45) / 0.55), 0.72);
        const topDip = Math.abs(x - 0.5) * 0.06;
        const dxShield = Math.abs(x - 0.5) - halfWidth;
        const dyTop = 0.19 + topDip - y;
        const dist = Math.max(dxShield, dyTop, y - 0.83);
        if (dist < aa) {
          insideShield = true;
          shieldEdgeDist = -dist;
        }
      }

      if (insideShield) {
        const sCover = Math.max(0, Math.min(1, shieldEdgeDist / (2 * aa)));
        // Crisp cyan-tinted white shield fill (#F0F9FF) with cyan border (#06B6D4)
        const isBorder = shieldEdgeDist < 0.045;
        const r = isBorder ? 6 : 240;
        const g = isBorder ? 182 : 249;
        const b = isBorder ? 212 : 255;
        blendPixel(rgba, idx, r, g, b, sCover);
      }

      // Checkmark inside shield (Royal blue #1D4ED8 / Navy #0F172A)
      const d1 = distToSegment(x, y, 0.35, 0.50, 0.46, 0.61);
      const d2 = distToSegment(x, y, 0.46, 0.61, 0.66, 0.39);
      const dCheck = Math.min(d1, d2);
      const stroke = Math.max(0.048, 0.8 / size);
      if (dCheck < stroke + aa) {
        const cCover = Math.max(0, Math.min(1, (stroke + aa - dCheck) / (2 * aa)));
        blendPixel(rgba, idx, 29, 78, 216, cCover);
      }
    }
  }

  return encodePng(size, size, rgba);
}

for (const size of [16, 32, 48, 128]) {
  const png = renderCertieIcon(size);
  const outPath = path.join(OUTPUT_DIR, `icon${size}.png`);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}
