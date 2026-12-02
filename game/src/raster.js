// LUMEN DRIFT — a tiny software rasterizer and a 5x7 bitmap font.
// The game draws into a plain pixel buffer, never a browser canvas:
// the browser blits the buffer with ImageData, and the screenshot maker
// encodes the very same buffer to PNG. One render path, two outputs.
import { clamp } from "./rng.js";

export const FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "·": ["00000", "00000", "00000", "01100", "01100", "00000", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
};

export function createCanvas(w, h) {
  return { w, h, data: new Uint8ClampedArray(w * h * 4) };
}

export function copyCanvas(dst, src) {
  dst.data.set(src.data);
}

function blendPixel(buf, x, y, rgb, alpha) {
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h || alpha <= 0) return;
  const i = (y * buf.w + x) * 4;
  const d = buf.data;
  const inv = 1 - alpha;
  d[i] = rgb[0] * alpha + d[i] * inv;
  d[i + 1] = rgb[1] * alpha + d[i + 1] * inv;
  d[i + 2] = rgb[2] * alpha + d[i + 2] * inv;
  d[i + 3] = 255;
}

function addPixel(buf, x, y, rgb, alpha) {
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h || alpha <= 0) return;
  const i = (y * buf.w + x) * 4;
  const d = buf.data;
  d[i] = Math.min(255, d[i] + rgb[0] * alpha);
  d[i + 1] = Math.min(255, d[i + 1] + rgb[1] * alpha);
  d[i + 2] = Math.min(255, d[i + 2] + rgb[2] * alpha);
  d[i + 3] = 255;
}

export function fillRect(buf, x, y, w, h, rgb, alpha) {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(buf.w, Math.ceil(x + w));
  const y1 = Math.min(buf.h, Math.ceil(y + h));
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      blendPixel(buf, px, py, rgb, alpha);
    }
  }
}

// Static night sky: vertical gradient plus soft nebula blobs. Painted once
// per field and reused as the base layer of every frame.
export function paintBackdrop(buf, field) {
  const d = buf.data;
  const top = [6, 10, 28];
  const mid = [11, 19, 48];
  const bot = [18, 10, 46];
  for (let y = 0; y < buf.h; y++) {
    const t = y / buf.h;
    let r;
    let g;
    let b;
    if (t < 0.55) {
      const k = t / 0.55;
      r = top[0] + (mid[0] - top[0]) * k;
      g = top[1] + (mid[1] - top[1]) * k;
      b = top[2] + (mid[2] - top[2]) * k;
    } else {
      const k = (t - 0.55) / 0.45;
      r = mid[0] + (bot[0] - mid[0]) * k;
      g = mid[1] + (bot[1] - mid[1]) * k;
      b = mid[2] + (bot[2] - mid[2]) * k;
    }
    for (let x = 0; x < buf.w; x++) {
      const i = (y * buf.w + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }
  for (const neb of field.nebulae) {
    drawGlowDisc(buf, neb.x, neb.y, neb.r, neb.rgb, neb.a);
  }
}

export function drawStars(buf, field) {
  for (const s of field.stars) {
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(field.time * s.tw + s.x * 0.013));
    drawDisc(buf, s.x, s.y, s.r, s.tint, 0.85 * tw);
  }
}

export function drawGlowDisc(buf, cx, cy, r, rgb, alpha) {
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(buf.w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(buf.h - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dd = dx * dx + dy * dy;
      if (dd >= r2) continue;
      const f = 1 - dd / r2;
      addPixel(buf, x, y, rgb, f * f * alpha);
    }
  }
}

export function drawDisc(buf, cx, cy, r, rgb, alpha) {
  const x0 = Math.max(0, Math.floor(cx - r - 1));
  const x1 = Math.min(buf.w - 1, Math.ceil(cx + r + 1));
  const y0 = Math.max(0, Math.floor(cy - r - 1));
  const y1 = Math.min(buf.h - 1, Math.ceil(cy + r + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > r + 1) continue;
      const edge = clamp((r + 0.6 - dist) / 1.6, 0, 1);
      blendPixel(buf, x, y, rgb, alpha * edge);
    }
  }
}

export function drawRing(buf, cx, cy, r, thick, rgb, alpha) {
  const x0 = Math.max(0, Math.floor(cx - r - thick));
  const x1 = Math.min(buf.w - 1, Math.ceil(cx + r + thick));
  const y0 = Math.max(0, Math.floor(cy - r - thick));
  const y1 = Math.min(buf.h - 1, Math.ceil(cy + r + thick));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < r - thick || dist > r + thick) continue;
      blendPixel(buf, x, y, rgb, alpha);
    }
  }
}

// Scanline-filled polygon; pts is an array of [x, y] pairs.
export function drawPoly(buf, pts, rgb, alpha) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(buf.h - 1, Math.ceil(maxY));
  for (let y = y0; y <= y1; y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + (b[0] - a[0]) * t);
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, Math.ceil(xs[k]));
      const x1 = Math.min(buf.w - 1, Math.floor(xs[k + 1]));
      for (let x = x0; x <= x1; x++) blendPixel(buf, x, y, rgb, alpha);
    }
  }
}

export function textWidth(text, scale) {
  const s = scale || 1;
  return String(text).length * 6 * s - s;
}

export function drawText(buf, text, x, y, scale, rgb, align, alpha) {
  const s = scale || 1;
  const a = alpha === undefined ? 1 : alpha;
  const str = String(text).toUpperCase();
  const w = textWidth(str, s);
  let cx = Math.round(x);
  if (align === "center") cx = Math.round(x - w / 2);
  else if (align === "right") cx = Math.round(x - w);
  for (let ci = 0; ci < str.length; ci++) {
    const glyph = FONT[str[ci]] || FONT[" "];
    const gx = cx + ci * 6 * s;
    for (let row = 0; row < 7; row++) {
      const bits = glyph[row];
      for (let col = 0; col < 5; col++) {
        if (bits[col] !== "1") continue;
        for (let dy = 0; dy < s; dy++) {
          for (let dx = 0; dx < s; dx++) {
            blendPixel(buf, gx + col * s + dx, Math.round(y) + row * s + dy, rgb, a);
          }
        }
      }
    }
  }
}
