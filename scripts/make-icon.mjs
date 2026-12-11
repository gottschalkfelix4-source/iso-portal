import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

/**
 * Erzeugt ein 256×256-PNG als Unraid-Icon: dunkle Kachel, Ring (ISO-Disc)
 * und ein Download-Pfeil. Keine Bildbibliothek nötig.
 */

const SIZE = 256;
const SS = 3;
const W = SIZE * SS;

const BG = [13, 20, 28];
const BORDER = [38, 54, 70];
const ACCENT = [76, 201, 240];

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));

function roundedRectSdf(x, y, half, radius) {
  const dx = Math.abs(x) - (half - radius);
  const dy = Math.abs(y) - (half - radius);
  const ax = Math.max(dx, 0);
  const ay = Math.max(dy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(dx, dy), 0) - radius;
}

function triangleCoverage(x, y, apexY, baseY, halfWidth) {
  const t = (y - apexY) / (baseY - apexY);
  if (t < 0 || t > 1) return 0;
  return Math.abs(x) <= halfWidth * t ? 1 : 0;
}

const cx = W / 2;
const cy = W / 2;
const scale = SS;

function sample(px, py) {
  const x = px - cx;
  const y = py - cy;

  const outer = roundedRectSdf(x, y, 122 * scale, 56 * scale);
  const bgCov = outer <= 0 ? 1 : 0;
  if (!bgCov) return [0, 0, 0, 0];

  let r = BG[0];
  let g = BG[1];
  let b = BG[2];

  const borderCov = clamp(1.5 * scale - Math.abs(outer));
  r += (BORDER[0] - r) * borderCov;
  g += (BORDER[1] - g) * borderCov;
  b += (BORDER[2] - b) * borderCov;

  const dist = Math.hypot(x, y);
  const ring = Math.abs(dist - 74 * scale) - 5.5 * scale;
  const ringCov = clamp(1.2 * scale - ring);
  r += (ACCENT[0] - r) * ringCov;
  g += (ACCENT[1] - g) * ringCov;
  b += (ACCENT[2] - b) * ringCov;

  const shaft = Math.abs(x) <= 5.5 * scale && y >= -34 * scale && y <= 22 * scale ? 1 : 0;
  const head = triangleCoverage(x, y, 18 * scale, 52 * scale, 26 * scale);
  const arrowCov = Math.max(shaft, head);
  r += (ACCENT[0] - r) * arrowCov;
  g += (ACCENT[1] - g) * arrowCov;
  b += (ACCENT[2] - b) * arrowCov;

  return [r, g, b, 255];
}

const rgba = Buffer.alloc(SIZE * SIZE * 4);

for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let sa = 0;
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const [r, g, b, a] = sample(x * SS + sx + 0.5, y * SS + sy + 0.5);
        sr += r * a;
        sg += g * a;
        sb += b * a;
        sa += a;
      }
    }
    const index = (y * SIZE + x) * 4;
    if (sa === 0) {
      rgba[index] = 0;
      rgba[index + 1] = 0;
      rgba[index + 2] = 0;
      rgba[index + 3] = 0;
    } else {
      rgba[index] = Math.round(sr / sa);
      rgba[index + 1] = Math.round(sg / sa);
      rgba[index + 2] = Math.round(sb / sa);
      rgba[index + 3] = Math.round(sa / (SS * SS));
    }
  }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0;
  rgba.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

mkdirSync("unraid", { recursive: true });
writeFileSync("unraid/icon.png", png);
console.log(`unraid/icon.png geschrieben (${png.length} Bytes)`);
