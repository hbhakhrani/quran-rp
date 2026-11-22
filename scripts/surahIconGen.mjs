import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 6 });

  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay;
  const h = denom === 0 ? 0 : Math.max(0, Math.min(1, (pax * bax + pay * bay) / denom));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - hx + r;
  const qy = Math.abs(py - cy) - hy + r;
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
    Math.min(Math.max(qx, qy), 0) -
    r
  );
}

// Signed distance to a circular arc centered at (cx, cy) with radius r between angles a0..a1 (radians, CW in screen coords)
function sdArc(px, py, cx, cy, r, a0, a1) {
  const dx = px - cx;
  const dy = py - cy;
  let ang = Math.atan2(dy, dx);

  // Normalize angles so a0 <= a1 and check if ang lies inside [a0, a1]
  const twoPi = Math.PI * 2;
  let rel = ((ang - a0) % twoPi + twoPi) % twoPi;
  const span = ((a1 - a0) % twoPi + twoPi) % twoPi;

  if (rel <= span) {
    return Math.abs(Math.hypot(dx, dy) - r);
  }
  const ex0 = cx + Math.cos(a0) * r;
  const ey0 = cy + Math.sin(a0) * r;
  const ex1 = cx + Math.cos(a1) * r;
  const ey1 = cy + Math.sin(a1) * r;
  return Math.min(Math.hypot(px - ex0, py - ey0), Math.hypot(px - ex1, py - ey1));
}

const PI = Math.PI;
const DEG = PI / 180;

/**
 * Clean geometric rounded sans-serif vector glyphs for digits 0-9
 * Normalized coordinate box: x in [0, 1], y in [0, 1.5]
 */
function sdDigit(ch, x, y) {
  let d = 999;
  const seg = (x0, y0, x1, y1) => {
    d = Math.min(d, sdSegment(x, y, x0, y0, x1, y1));
  };
  const arc = (cx, cy, r, a0Deg, a1Deg) => {
    d = Math.min(d, sdArc(x, y, cx, cy, r, a0Deg * DEG, a1Deg * DEG));
  };

  switch (ch) {
    case '0': {
      // Rounded stadium loop
      d = Math.abs(sdRoundedBox(x, y, 0.5, 0.75, 0.42, 0.68, 0.40));
      break;
    }
    case '1': {
      seg(0.55, 0.08, 0.55, 1.42);
      seg(0.24, 0.32, 0.55, 0.08);
      seg(0.22, 1.42, 0.86, 1.42);
      break;
    }
    case '2': {
      arc(0.50, 0.44, 0.37, 195, 398);
      seg(0.81, 0.66, 0.14, 1.42);
      seg(0.14, 1.42, 0.88, 1.42);
      break;
    }
    case '3': {
      arc(0.49, 0.40, 0.33, 210, 450);
      arc(0.50, 1.07, 0.36, 270, 515);
      break;
    }
    case '4': {
      seg(0.72, 0.08, 0.72, 1.42);
      seg(0.70, 0.08, 0.12, 0.98);
      seg(0.12, 0.98, 0.90, 0.98);
      break;
    }
    case '5': {
      seg(0.84, 0.08, 0.22, 0.08);
      seg(0.22, 0.08, 0.17, 0.68);
      seg(0.17, 0.68, 0.52, 0.68);
      arc(0.51, 1.05, 0.37, 270, 515);
      break;
    }
    case '6': {
      // Upper sweeping curve + bottom loop
      arc(0.56, 0.52, 0.44, 180, 290);
      seg(0.12, 0.52, 0.12, 1.04);
      d = Math.min(d, Math.abs(Math.hypot(x - 0.50, y - 1.04) - 0.38));
      break;
    }
    case '7': {
      seg(0.14, 0.08, 0.88, 0.08);
      seg(0.88, 0.08, 0.38, 1.42);
      break;
    }
    case '8': {
      d = Math.min(
        Math.abs(Math.hypot(x - 0.50, y - 0.40) - 0.33),
        Math.abs(Math.hypot(x - 0.50, y - 1.07) - 0.36)
      );
      break;
    }
    case '9': {
      d = Math.abs(Math.hypot(x - 0.50, y - 0.46) - 0.38);
      seg(0.88, 0.46, 0.88, 0.98);
      arc(0.44, 0.98, 0.44, 0, 110);
      break;
    }
  }

  return d;
}

/**
 * Renders a high-contrast yellow-on-black PNG icon displaying a Surah number (1..114).
 */
export function renderSurahNumberIcon(surahNumber, size) {
  const text = String(surahNumber);
  const len = text.length;

  // Layout parameters in 512x512 virtual space (kept comfortably inside Android maskable safe zone!)
  let glyphW;
  let glyphH;
  let gap;
  let strokeRadius;

  if (len === 1) {
    glyphW = 190;
    glyphH = 285;
    gap = 0;
    strokeRadius = 26;
  } else if (len === 2) {
    glyphW = 148;
    glyphH = 236;
    gap = 28;
    strokeRadius = 22;
  } else {
    // 3 digits (100..114)
    glyphW = 104;
    glyphH = 196;
    gap = 18;
    strokeRadius = 17;
  }

  const totalW = len * glyphW + (len - 1) * gap;
  const startX = (512 - totalW) / 2;
  const startY = (512 - glyphH) / 2;

  const rgba = Buffer.alloc(size * size * 4);
  // 2x2 supersampling keeps generation super fast (~1s for all 114 surahs) while staying crisp!
  const offsets = [-0.25, 0.25];
  const weight = 0.25;
  const scaleTo512 = 512 / size;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;

      for (let oyIdx = 0; oyIdx < 2; oyIdx++) {
        const ny = (y + 0.5 + offsets[oyIdx]) * scaleTo512;
        for (let oxIdx = 0; oxIdx < 2; oxIdx++) {
          const nx = (x + 0.5 + offsets[oxIdx]) * scaleTo512;

          let hitDigit = false;
          // Bounding box quick reject for huge speedup
          if (
            nx >= startX - strokeRadius - 2 &&
            nx <= startX + totalW + strokeRadius + 2 &&
            ny >= startY - strokeRadius - 2 &&
            ny <= startY + glyphH + strokeRadius + 2
          ) {
            for (let i = 0; i < len; i++) {
              const gx0 = startX + i * (glyphW + gap);
              if (nx < gx0 - strokeRadius - 2 || nx > gx0 + glyphW + strokeRadius + 2) {
                continue;
              }
              const lx = (nx - gx0) / glyphW;
              const ly = ((ny - startY) / glyphH) * 1.5;
              // Normalize stroke radius to glyph coordinate space
              const normStroke = strokeRadius / glyphW;
              if (sdDigit(text[i], lx, ly) <= normStroke) {
                hitDigit = true;
                break;
              }
            }
          }

          if (hitDigit) {
            rAcc += 255 * weight;
            gAcc += 230 * weight;
            bAcc += 0 * weight;
          } else {
            // Subtle high-contrast dark-gold rounded frame matching the main Q icon
            const frameDist = Math.abs(sdRoundedBox(nx, ny, 256, 256, 224, 224, 98)) - 5;
            if (frameDist <= 0) {
              rAcc += 64 * weight;
              gAcc += 58 * weight;
              bAcc += 0 * weight;
            }
          }
        }
      }

      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(rAcc);
      rgba[idx + 1] = Math.round(gAcc);
      rgba[idx + 2] = Math.round(bAcc);
      rgba[idx + 3] = 255;
    }
  }

  return encodePng(size, size, rgba);
}
