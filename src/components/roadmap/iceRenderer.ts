// ============================================================
// Dark Cracked Black-Ice Canvas Renderer
// ============================================================

interface Point {
  x: number;
  y: number;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number): number {
  return (
    valueNoise2D(x, y) * 0.55 +
    valueNoise2D(x * 2.1, y * 2.1) * 0.3 +
    valueNoise2D(x * 4.3, y * 4.3) * 0.15
  );
}

function buildJaggedCrack(
  p0: Point,
  p1: Point,
  rand: () => number,
  depth: number,
  roughness: number,
): Point[] {
  let pts: Point[] = [p0, p1];
  let disp = roughness;
  for (let d = 0; d < depth; d++) {
    const next: Point[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const offset = (rand() - 0.5) * disp * len;
      const along = 0.42 + rand() * 0.16;
      next.push({
        x: a.x + dx * along + nx * offset,
        y: a.y + dy * along + ny * offset,
      });
      next.push(b);
    }
    pts = next;
    disp *= 0.58;
  }
  return pts;
}

/**
 * Renders a dark black-ice texture with
 * subsurface frost rime clouds and randomized zigzag fractal fractures.
 */
export function drawRealisticFrozenIce(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(120, Math.round(cssWidth));
  const h = Math.max(20, Math.round(cssHeight));

  canvas.width = w * dpr;
  canvas.height = h * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Deep dark obsidian black-ice base
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#141a24');
  baseGrad.addColorStop(0.35, '#10141c');
  baseGrad.addColorStop(0.75, '#0f131b');
  baseGrad.addColorStop(1, '#131923');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // 2. Cloudy subsurface frost rime patches via 2D fractal noise
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (octx) {
    const img = octx.createImageData(w, h);
    const data = img.data;
    for (let y = 0; y < h; y++) {
      const edgeDist = Math.min(y, h - 1 - y);
      const rimFactor = edgeDist < 6 ? (1 - edgeDist / 6) * 0.18 : 0;
      for (let x = 0; x < w; x++) {
        const n = fbm2D(x * 0.035, y * 0.065);
        const fine = valueNoise2D(x * 0.18, y * 0.22);
        const cloud = Math.max(0, n - 0.42) * 0.34 + rimFactor * (0.45 + fine * 0.7);
        const alpha = Math.min(0.36, cloud);
        const idx = (y * w + x) * 4;
        data[idx] = 148;
        data[idx + 1] = 182;
        data[idx + 2] = 210;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    octx.putImageData(img, 0, 0);
    ctx.drawImage(off, 0, 0, w, h);
  }

  // 3. Organic random zigzag fractal fracture network
  const rand = mulberry32(47183);

  const strokeCrack = (
    pts: Point[],
    baseWidth: number,
    brightAlpha: number,
    haloAlpha: number,
    taper = false,
  ) => {
    if (pts.length < 2) return;

    if (haloAlpha > 0.01) {
      ctx.save();
      ctx.strokeStyle = `rgba(122, 158, 190, ${haloAlpha})`;
      ctx.lineWidth = baseWidth * 3.1;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(4, 7, 12, 0.8)';
    ctx.lineWidth = baseWidth * 0.95;
    ctx.beginPath();
    ctx.moveTo(pts[0].x + 0.6, pts[0].y + 0.7);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x + 0.6, pts[i].y + 0.7);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < pts.length - 1; i++) {
      const t = i / (pts.length - 1);
      const widthScale = taper ? 1 - t * 0.72 : 0.75 + 0.38 * Math.sin(t * Math.PI);
      const glint = 0.42 + 0.58 * valueNoise2D(pts[i].x * 0.15, pts[i].y * 0.2);
      const a = Math.min(0.84, brightAlpha * glint);

      ctx.strokeStyle = `rgba(186, 214, 236, ${a})`;
      ctx.lineWidth = Math.max(0.32, baseWidth * widthScale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
      ctx.stroke();
    }
  };

  const numPrimary = Math.max(12, Math.round(w / 46));
  const primaryCracks: Point[][] = [];

  for (let r = 0; r < numPrimary; r++) {
    const startFromTop = rand() > 0.45;
    const x0 = rand() * w;
    const y0 = startFromTop ? -1 : h + 1;
    const horizontalSpan = (rand() - 0.5) * 145;
    const x1 = x0 + horizontalSpan;
    const y1 = startFromTop ? h + 1 : -1;

    const roughness = 0.52 + rand() * 0.16;
    const mainPts = buildJaggedCrack({ x: x0, y: y0 }, { x: x1, y: y1 }, rand, 4, roughness);
    primaryCracks.push(mainPts);
    strokeCrack(mainPts, 0.9 + rand() * 0.45, 0.62, 0.1, false);
  }

  const numLongVeins = Math.max(4, Math.round(w / 170));
  for (let v = 0; v < numLongVeins; v++) {
    const x0 = rand() * (w - 90);
    const y0 = 2 + rand() * (h - 4);
    const x1 = x0 + 70 + rand() * 120;
    const y1 = 2 + rand() * (h - 4);
    const veinPts = buildJaggedCrack({ x: x0, y: y0 }, { x: x1, y: y1 }, rand, 4, 0.48);
    primaryCracks.push(veinPts);
    strokeCrack(veinPts, 0.85 + rand() * 0.3, 0.56, 0.08, false);
  }

  for (const crack of primaryCracks) {
    const branchCount = rand() > 0.25 ? (rand() > 0.55 ? 2 : 1) : 0;
    for (let b = 0; b < branchCount; b++) {
      const idx = Math.max(
        1,
        Math.min(crack.length - 2, Math.floor((0.15 + rand() * 0.7) * crack.length)),
      );
      const origin = crack[idx];

      const jGrad = ctx.createRadialGradient(origin.x, origin.y, 0, origin.x, origin.y, 6 + rand() * 7);
      jGrad.addColorStop(0, 'rgba(175, 206, 232, 0.17)');
      jGrad.addColorStop(1, 'rgba(175, 206, 232, 0)');
      ctx.fillStyle = jGrad;
      ctx.fillRect(origin.x - 14, origin.y - 14, 28, 28);

      const angle = rand() * Math.PI * 2;
      const dist = 16 + rand() * 44;
      const bx = origin.x + Math.cos(angle) * dist;
      const by = Math.max(-1, Math.min(h + 1, origin.y + Math.sin(angle) * (dist * 0.65)));
      const branchPts = buildJaggedCrack(origin, { x: bx, y: by }, rand, 3, 0.54);
      strokeCrack(branchPts, 0.72, 0.48, 0.05, true);

      if (branchPts.length > 3 && rand() > 0.35) {
        const sOrigin = branchPts[Math.floor(branchPts.length * (0.35 + rand() * 0.3))];
        const sAngle = angle + (rand() > 0.5 ? 1 : -1) * (0.6 + rand() * 0.9);
        const sDist = 8 + rand() * 18;
        const sx = sOrigin.x + Math.cos(sAngle) * sDist;
        const sy = Math.max(-1, Math.min(h + 1, sOrigin.y + Math.sin(sAngle) * sDist));
        const splinterPts = buildJaggedCrack(sOrigin, { x: sx, y: sy }, rand, 2, 0.45);
        strokeCrack(splinterPts, 0.44, 0.35, 0, true);
      }
    }
  }

  // 4. Patchy frosted top & bottom rim highlight
  for (let x = 0; x < w; x += 2) {
    const topFrost = valueNoise2D(x * 0.08, 1.3);
    if (topFrost > 0.35) {
      ctx.fillStyle = `rgba(195, 220, 240, ${(topFrost - 0.35) * 0.52})`;
      ctx.fillRect(x, 0, 2, 1.2);
    }
    const botFrost = valueNoise2D(x * 0.08, 9.7);
    if (botFrost > 0.38) {
      ctx.fillStyle = `rgba(165, 194, 218, ${(botFrost - 0.38) * 0.42})`;
      ctx.fillRect(x, h - 1.2, 2, 1.2);
    }
  }
}
