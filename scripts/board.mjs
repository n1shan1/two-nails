// Draws the plywood in public/board.avif: node scripts/board.mjs
// Peeled veneer shows long bands that bend around each other. The picture repeats in both directions without a seam.
import { join } from "node:path";
import sharp from "sharp";

const W = 1600, H = 1200;
let seed = 7;
const random = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
/** Smooth noise that wraps around: `cx` by `cy` cells over the whole picture. */
function noise(cx, cy) {
  const grid = Float32Array.from({ length: cx * cy }, () => random() * 2 - 1), s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const u = (x / W) * cx, v = (y / H) * cy, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j);
    const g = (p, q) => grid[(((q % cy) + cy) % cy) * cx + (((p % cx) + cx) % cx)];
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
  };
}
const bend = noise(2, 4), wave = noise(4, 11), ripple = noise(9, 40), fiber = noise(26, 700), pore = noise(90, 1100), cloud = noise(3, 3), patchy = noise(6, 60);
const PALE = [235, 207, 158], WARM = [205, 158, 98], DARK = [170, 118, 66];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const px = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  // Rings: a slow rise and a quick fall, like the wood of one summer and one autumn.
  const t = (y / H) * 17 + bend(x, y) * 5.2 + wave(x, y) * 0.8 + ripple(x, y) * 0.13 + fiber(x, y) * 0.05, ring = t - Math.floor(t);
  const late = Math.pow(ring, 3.2) * (1 - Math.max(0, (ring - 0.93) / 0.07));
  const fine = fiber(x, y) * 0.5 + pore(x, y) * 0.5;
  let c = mix(PALE, WARM, Math.min(1, Math.max(0, late * (0.36 + patchy(x, y) * 0.22) + 0.16 + cloud(x, y) * 0.1 + fine * 0.13)));
  const hair = fiber(x + 311, y + 97);
  if (hair > 0.62) c = mix(c, DARK, (hair - 0.62) * 0.55);
  for (let i = 0; i < 3; i++) px[(y * W + x) * 3 + i] = Math.max(0, Math.min(255, c[i] + (random() - 0.5) * 5));
}
const out = join(import.meta.dirname, "../public/board.avif");
const info = await sharp(px, { raw: { width: W, height: H, channels: 3 } }).avif({ quality: 46, effort: 6 }).toFile(out);
console.log(`${Math.round(info.size / 1024)} KB`);
if (process.argv[2]) await sharp(out).png().toFile(process.argv[2]);
