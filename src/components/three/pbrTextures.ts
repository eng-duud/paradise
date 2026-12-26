import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/** Deterministic PRNG (Mulberry32) so procedural textures and botanical placement stay consistent */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function clampByte(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

function writeRgb(data: Uint8ClampedArray, idx: number, r: number, g: number, b: number): void {
  data[idx] = clampByte(r);
  data[idx + 1] = clampByte(g);
  data[idx + 2] = clampByte(b);
  data[idx + 3] = 255;
}

function writeGray(data: Uint8ClampedArray, idx: number, value: number): void {
  const byte = clampByte(value);
  data[idx] = byte;
  data[idx + 1] = byte;
  data[idx + 2] = byte;
  data[idx + 3] = 255;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  {
    color = false,
    repeatX = 1,
    repeatY = 1,
    wrapS = THREE.RepeatWrapping,
    wrapT = THREE.RepeatWrapping,
  }: {
    color?: boolean;
    repeatX?: number;
    repeatY?: number;
    wrapS?: THREE.Wrapping;
    wrapT?: THREE.Wrapping;
  } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const cache = new Map<string, unknown>();

function cached<T>(key: string, build: () => T): T {
  if (cache.has(key)) return cache.get(key) as T;
  const value = build();
  cache.set(key, value);
  return value;
}

/** Smooth periodic 2D value noise for organic stone & leather grain */
function createPeriodicNoise(gridSize: number, seed: number) {
  const rng = mulberry32(seed);
  const grid = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();

  return (u: number, v: number): number => {
    const x = ((u % 1) + 1) % 1;
    const y = ((v % 1) + 1) % 1;
    const gx = x * gridSize;
    const gy = y * gridSize;
    const x0 = Math.floor(gx) % gridSize;
    const y0 = Math.floor(gy) % gridSize;
    const x1 = (x0 + 1) % gridSize;
    const y1 = (y0 + 1) % gridSize;
    const fx = gx - Math.floor(gx);
    const fy = gy - Math.floor(gy);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = grid[y0 * gridSize + x0];
    const n10 = grid[y0 * gridSize + x1];
    const n01 = grid[y1 * gridSize + x0];
    const n11 = grid[y1 * gridSize + x1];
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  };
}

/** 1. Polished olive-jade serpentine stone (perfume spherical cap) */
export function getJadeStoneTextures(): PbrTextureSet {
  return cached('jade', () => {
    const size = 512;
    const [cCanvas, cCtx] = makeCanvas(size, size);
    const [bCanvas, bCtx] = makeCanvas(size, size);
    const [rCanvas, rCtx] = makeCanvas(size, size);
    const cImg = cCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);

    const n1 = createPeriodicNoise(8, 101);
    const n2 = createPeriodicNoise(16, 202);
    const n3 = createPeriodicNoise(32, 303);
    const n4 = createPeriodicNoise(64, 404);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const base = n1(u, v) * 0.5 + n2(u, v) * 0.28 + n3(u, v) * 0.14 + n4(u, v) * 0.08;
        const warp = n2(u + 0.3, v + 0.7) * 0.2 + n3(u, v) * 0.07;
        const veinSignal = Math.abs(Math.sin((u * 3.0 + v * 1.4 + warp) * Math.PI * 2));
        const vein = Math.pow(Math.max(0, 1 - veinSignal * 5.0), 2.3);
        const darkVein = Math.pow(Math.max(0, 1 - Math.abs(Math.sin((v * 2.2 - u * 1.5 + warp * 1.2) * Math.PI * 2)) * 5.8), 2.0);
        const crystalFleck = Math.max(0, n4(u * 2, v * 2) - 0.72) * 1.8;

        // Deeper olive-jade richness matching 01-paradise-sands-perfume.jpg
        let r = 42 + base * 44;
        let g = 58 + base * 52;
        let b = 22 + base * 22;

        r = r * (1 - darkVein * 0.42) + 22 * darkVein * 0.42;
        g = g * (1 - darkVein * 0.42) + 32 * darkVein * 0.42;
        b = b * (1 - darkVein * 0.42) + 12 * darkVein * 0.42;

        r += vein * (152 - r) * 0.58 + crystalFleck * 18;
        g += vein * (166 - g) * 0.58 + crystalFleck * 22;
        b += vein * (108 - b) * 0.58 + crystalFleck * 14;

        const idx = (y * size + x) * 4;
        writeRgb(cImg.data, idx, r, g, b);
        // Ultra-subtle mineral surface variation under glossy clearcoat
        writeGray(bImg.data, idx, 128 + (base - 0.5) * 34 + vein * 28 - darkVein * 24);
        writeGray(rImg.data, idx, 24 + base * 20 + vein * 24 + darkVein * 10);
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    return {
      map: finalizeTexture(cCanvas, { color: true }),
      bumpMap: finalizeTexture(bCanvas, { color: false }),
      roughnessMap: finalizeTexture(rCanvas, { color: false }),
    };
  });
}

/** 2. Brushed champagne-gold metal (horizontal collar or radial lid/case) */
export function getBrushedMetalTextures(
  mode: 'horizontal' | 'radial'
): { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  return cached(`brushed-${mode}`, () => {
    const size = 512;
    const [bCanvas, bCtx] = makeCanvas(size, size);
    const [rCanvas, rCtx] = makeCanvas(size, size);
    const rng = mulberry32(mode === 'horizontal' ? 505 : 606);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#404040';
    rCtx.fillRect(0, 0, size, size);

    if (mode === 'horizontal') {
      for (let y = 0; y < size; y++) {
        const shade = 112 + Math.floor((rng() - 0.5) * 44);
        const rough = 52 + Math.floor(rng() * 34);
        bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
        bCtx.fillRect(0, y, size, 1);
        rCtx.fillStyle = `rgb(${rough},${rough},${rough})`;
        rCtx.fillRect(0, y, size, 1);
      }
    } else {
      const cx = size / 2;
      const cy = size / 2;
      for (let i = 0; i < 1400; i++) {
        const angle = (i / 1400) * Math.PI * 2;
        const shade = 110 + Math.floor((rng() - 0.5) * 46);
        const rough = 48 + Math.floor(rng() * 36);
        const endX = cx + Math.cos(angle) * size * 0.72;
        const endY = cy + Math.sin(angle) * size * 0.72;

        bCtx.strokeStyle = `rgba(${shade},${shade},${shade},0.45)`;
        bCtx.lineWidth = 1.2;
        bCtx.beginPath();
        bCtx.moveTo(cx, cy);
        bCtx.lineTo(endX, endY);
        bCtx.stroke();

        rCtx.strokeStyle = `rgba(${rough},${rough},${rough},0.55)`;
        rCtx.lineWidth = 1.2;
        rCtx.beginPath();
        rCtx.moveTo(cx, cy);
        rCtx.lineTo(endX, endY);
        rCtx.stroke();
      }
      for (let r = 8; r < size * 0.5; r += 2) {
        const alpha = 0.08 + rng() * 0.08;
        const val = rng() > 0.5 ? 210 : 60;
        bCtx.strokeStyle = `rgba(${val},${val},${val},${alpha})`;
        bCtx.lineWidth = 0.8;
        bCtx.beginPath();
        bCtx.arc(cx, cy, r, 0, Math.PI * 2);
        bCtx.stroke();
      }
    }

    return {
      bumpMap: finalizeTexture(bCanvas, { color: false }),
      roughnessMap: finalizeTexture(rCanvas, { color: false }),
    };
  });
}

/** 3. Deep olive metallic radial sunburst watch dial */
export function getWatchDialTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  return cached('watch-dial', () => {
    const size = 1024;
    const [cCanvas, cCtx] = makeCanvas(size, size);
    const [rCanvas, rCtx] = makeCanvas(size, size);
    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const rng = mulberry32(707);

    const rays = 1440;
    const rayNoise = new Float32Array(rays);
    for (let i = 0; i < rays; i++) rayNoise[i] = rng() - 0.5;

    const half = size / 2;
    for (let y = 0; y < size; y++) {
      const dy = (y - half) / half;
      for (let x = 0; x < size; x++) {
        const dx = (x - half) / half;
        const rDist = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);
        const rayIdx = Math.floor((((angle + Math.PI) / (Math.PI * 2)) % 1) * rays);
        const fineBrush = rayNoise[rayIdx] * 0.08;

        const sunburst =
          Math.pow(Math.abs(Math.cos(angle - 0.55)), 1.65) * 0.65 +
          Math.pow(Math.abs(Math.cos(angle - 0.55 + Math.PI * 0.5)), 6.0) * 0.14;
        const vignette = Math.max(0, 1 - Math.pow(rDist, 2.2) * 0.36);
        const lum = Math.max(0, Math.min(1, 0.28 + sunburst * 0.58 + fineBrush)) * vignette;

        const idx = (y * size + x) * 4;
        writeRgb(cImg.data, idx, 28 + lum * 56, 44 + lum * 68, 23 + lum * 40);
        writeGray(rImg.data, idx, 62 + (1 - sunburst) * 42 + fineBrush * 120);
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    // Subtle dark outer chapter ring
    cCtx.strokeStyle = 'rgba(18, 26, 14, 0.45)';
    cCtx.lineWidth = 4;
    cCtx.beginPath();
    cCtx.arc(half, half, half * 0.94, 0, Math.PI * 2);
    cCtx.stroke();

    // Subtle concentric micro-track ring
    cCtx.strokeStyle = 'rgba(222, 194, 120, 0.18)';
    cCtx.lineWidth = 1.5;
    cCtx.beginPath();
    cCtx.arc(half, half, half * 0.895, 0, Math.PI * 2);
    cCtx.stroke();

    // Crisp radial 60-minute chapter ticks (bolder every 5 minutes)
    cCtx.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isMajor = i % 5 === 0;
      const rOuter = half * 0.89;
      const rInner = half * (isMajor ? 0.845 : 0.865);
      cCtx.strokeStyle = isMajor ? 'rgba(232, 204, 128, 0.72)' : 'rgba(224, 196, 124, 0.42)';
      cCtx.lineWidth = isMajor ? 2.6 : 1.4;
      cCtx.beginPath();
      cCtx.moveTo(half + Math.cos(a) * rInner, half + Math.sin(a) * rInner);
      cCtx.lineTo(half + Math.cos(a) * rOuter, half + Math.sin(a) * rOuter);
      cCtx.stroke();
    }

    return {
      map: finalizeTexture(cCanvas, { color: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
      roughnessMap: finalizeTexture(rCanvas, { color: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
    };
  });
}

/** 4. Pebbled cognac leather strap with fine perimeter stitching */
export function getCognacLeatherTextures(): PbrTextureSet {
  return cached('cognac-leather', () => {
    const size = 512;
    const [cCanvas, cCtx] = makeCanvas(size, size);
    const [bCanvas, bCtx] = makeCanvas(size, size);
    const [rCanvas, rCtx] = makeCanvas(size, size);
    const cImg = cCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);

    const macro = createPeriodicNoise(12, 808);
    const pebble = createPeriodicNoise(56, 909);
    const micro = createPeriodicNoise(96, 1010);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const m = macro(u, v);
        const grain = Math.sin(pebble(u, v) * Math.PI * 0.95) * 0.7 + micro(u, v) * 0.3;

        const idx = (y * size + x) * 4;
        writeRgb(cImg.data, idx, 126 + m * 36 + grain * 26, 74 + m * 24 + grain * 19, 38 + m * 14 + grain * 11);
        writeGray(bImg.data, idx, 90 + grain * 115);
        writeGray(rImg.data, idx, 150 + (1 - grain) * 52);
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    cCtx.strokeStyle = '#C99666';
    cCtx.lineWidth = 4;
    cCtx.setLineDash([14, 10]);
    bCtx.strokeStyle = '#F0F0F0';
    bCtx.lineWidth = 4;
    bCtx.setLineDash([14, 10]);
    for (const sx of [40, size - 40]) {
      cCtx.beginPath();
      cCtx.moveTo(sx, 0);
      cCtx.lineTo(sx, size);
      cCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(sx, 0);
      bCtx.lineTo(sx, size);
      bCtx.stroke();
    }

    return {
      map: finalizeTexture(cCanvas, { color: true, repeatX: 1, repeatY: 2 }),
      bumpMap: finalizeTexture(bCanvas, { color: false, repeatX: 1, repeatY: 2 }),
      roughnessMap: finalizeTexture(rCanvas, { color: false, repeatX: 1, repeatY: 2 }),
    };
  });
}

/** 5. Soft sand-beige lambskin ear cushion with subtle radial compression creases */
export function getEarCushionTextures(): PbrTextureSet {
  return cached('ear-cushion', () => {
    const size = 512;
    const [cCanvas, cCtx] = makeCanvas(size, size);
    const [bCanvas, bCtx] = makeCanvas(size, size);
    const [rCanvas, rCtx] = makeCanvas(size, size);
    const cImg = cCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);

    const fine = createPeriodicNoise(64, 1111);
    const creaseNoise = createPeriodicNoise(18, 1212);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const crease =
          Math.sin(u * Math.PI * 2 * 22 + creaseNoise(u, v) * 3.8) * 0.5 +
          Math.sin(u * Math.PI * 2 * 39 + creaseNoise(v, u) * 2.5) * 0.35;
        const wrinkle = crease * 0.5 * Math.pow(Math.sin(v * Math.PI), 0.7);
        const micro = (fine(u, v) - 0.5) * 0.14;
        const shade = 1 + wrinkle * 0.08 + micro * 0.08;

        const idx = (y * size + x) * 4;
        writeRgb(cImg.data, idx, 209 * shade, 197 * shade, 179 * shade);
        writeGray(bImg.data, idx, 128 + wrinkle * 72 + micro * 48);
        writeGray(rImg.data, idx, 162 - wrinkle * 20 + micro * 25);
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    return {
      map: finalizeTexture(cCanvas, { color: true }),
      bumpMap: finalizeTexture(bCanvas, { color: false }),
      roughnessMap: finalizeTexture(rCanvas, { color: false }),
    };
  });
}

/** 6. Authentic porous natural travertine limestone (boutique pedestal) */
export function getTravertineTextures(): PbrTextureSet {
  return cached('travertine', () => {
    const width = 1024;
    const height = 512;
    const [cCanvas, cCtx] = makeCanvas(width, height);
    const [bCanvas, bCtx] = makeCanvas(width, height);
    const [rCanvas, rCtx] = makeCanvas(width, height);
    const cImg = cCtx.createImageData(width, height);
    const bImg = bCtx.createImageData(width, height);
    const rImg = rCtx.createImageData(width, height);

    const strata = createPeriodicNoise(12, 1313);
    const mid = createPeriodicNoise(32, 1414);
    const pores = createPeriodicNoise(88, 1515);

    for (let y = 0; y < height; y++) {
      const v = y / height;
      const bandShift = Math.sin(v * Math.PI * 16) * 0.08 + Math.sin(v * Math.PI * 6.5) * 0.14;
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const bed = strata(u * 0.35, v * 2.2) * 0.55 + mid(u * 0.7, v * 3.8) * 0.3 + bandShift;
        const micro = pores(u * 1.4, v * 1.4);

        let r = 198 + bed * 44 - (micro - 0.5) * 20;
        let g = 178 + bed * 42 - (micro - 0.5) * 20;
        let b = 148 + bed * 38 - (micro - 0.5) * 18;
        let bump = 175 + bed * 36 - (micro - 0.5) * 26;
        let rough = 158 + (1 - bed) * 35;

        if (micro > 0.79 && mid(u * 1.8, v * 2.6) > 0.42) {
          const depth = Math.min(1, (micro - 0.79) / 0.19);
          r *= 1 - depth * 0.44;
          g *= 1 - depth * 0.45;
          b *= 1 - depth * 0.46;
          bump = 24 + (1 - depth) * 70;
          rough = 225;
        }

        const idx = (y * width + x) * 4;
        writeRgb(cImg.data, idx, r, g, b);
        writeGray(bImg.data, idx, bump);
        writeGray(rImg.data, idx, rough);
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    const rng = mulberry32(1616);
    for (let i = 0; i < 160; i++) {
      const cx = rng() * width;
      const cy = rng() * height;
      const rw = 3 + rng() * 16;
      const rh = 1 + rng() * 2.8;
      const rot = (rng() - 0.5) * 0.14;
      const alpha = 0.28 + rng() * 0.42;

      for (const [ctx, style] of [
        [cCtx, `rgba(98, 79, 56, ${alpha})`],
        [bCtx, `rgba(22, 22, 22, ${Math.min(1, alpha + 0.2)})`],
        [rCtx, 'rgba(240, 240, 240, 0.85)'],
      ] as const) {
        ctx.fillStyle = style;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw, rh, rot, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return {
      map: finalizeTexture(cCanvas, { color: true }),
      bumpMap: finalizeTexture(bCanvas, { color: false }),
      roughnessMap: finalizeTexture(rCanvas, { color: false }),
    };
  });
}

/** 7. Warm-sand smooth box calfskin leather (crossbody bag matching 09-everyday-crossbody-bag.jpg) */
export function getSandCalfskinTextures(): PbrTextureSet {
  return cached('sand-calfskin', () => {
    const size = 512;
    const [cCanvas, cCtx] = makeCanvas(size, size);
    const [bCanvas, bCtx] = makeCanvas(size, size);
    const [rCanvas, rCtx] = makeCanvas(size, size);
    const cImg = cCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);

    const macro = createPeriodicNoise(8, 2101);
    const mid = createPeriodicNoise(28, 2202);
    const fine = createPeriodicNoise(96, 2303);
    const micro = createPeriodicNoise(160, 2404);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const warmth = (macro(u, v) - 0.5) * 14 + (mid(u, v) - 0.5) * 6;
        const pebble = Math.sin(fine(u * 1.4, v * 1.4) * Math.PI);
        const pore = micro(u * 1.8, v * 1.8);
        const grain = (pebble - 0.5) * 0.55 + (pore - 0.5) * 0.45;

        const idx = (y * size + x) * 4;
        writeRgb(cImg.data, idx, 208 + warmth + grain * 7, 183 + warmth * 0.92 + grain * 6.5, 154 + warmth * 0.8 + grain * 6);
        writeGray(bImg.data, idx, 128 + grain * 42 + (mid(u, v) - 0.5) * 16);
        writeGray(rImg.data, idx, 150 - grain * 18 + (macro(u, v) - 0.5) * 16);
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    return {
      map: finalizeTexture(cCanvas, { color: true, repeatX: 1.5, repeatY: 1.5 }),
      bumpMap: finalizeTexture(bCanvas, { color: false, repeatX: 1.5, repeatY: 1.5 }),
      roughnessMap: finalizeTexture(rCanvas, { color: false, repeatX: 1.5, repeatY: 1.5 }),
    };
  });
}

/** 8. Smooth matte natural river-stone / limestone pebble textures */
export function getRiverPebbleTextures(): PbrTextureSet {
  return cached('river-pebble', () => {
    const size = 256;
    const [cCanvas, cCtx] = makeCanvas(size, size);
    const [bCanvas, bCtx] = makeCanvas(size, size);
    const [rCanvas, rCtx] = makeCanvas(size, size);
    const cImg = cCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);

    const mottle = createPeriodicNoise(8, 3101);
    const mid = createPeriodicNoise(24, 3202);
    const speck = createPeriodicNoise(80, 3303);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const tone = (mottle(u, v) - 0.5) * 28 + (mid(u, v) - 0.5) * 14;
        const mineral = speck(u * 1.3, v * 1.3);
        let lum = 224 + tone;

        if (mineral > 0.84) lum -= 26;
        else if (mineral < 0.14) lum += 14;

        const idx = (y * size + x) * 4;
        const cVal = Math.min(255, Math.max(150, Math.round(lum)));
        writeRgb(cImg.data, idx, cVal, Math.max(145, cVal - 2), Math.max(140, cVal - 6));
        writeGray(bImg.data, idx, 128 + (mid(u, v) - 0.5) * 52 + (mineral - 0.5) * 34);
        writeGray(rImg.data, idx, Math.min(210, Math.max(155, Math.round(182 + (mottle(u, v) - 0.5) * 34 + (mineral - 0.5) * 20))));
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    return {
      map: finalizeTexture(cCanvas, { color: true }),
      bumpMap: finalizeTexture(bCanvas, { color: false }),
      roughnessMap: finalizeTexture(rCanvas, { color: false }),
    };
  });
}

/** 9. Acid-etched sandblasted frosted apothecary glass micro-grain */
export function getFrostedGlassTextures(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  return cached('frosted-glass', () => {
    const size = 512;
    const [bCanvas, bCtx] = makeCanvas(size, size);
    const [rCanvas, rCtx] = makeCanvas(size, size);
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);

    const fine = createPeriodicNoise(128, 4101);
    const micro = createPeriodicNoise(256, 4202);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const grit = (fine(u * 1.5, v * 1.5) - 0.5) * 0.55 + (micro(u * 2.0, v * 2.0) - 0.5) * 0.45;
        const idx = (y * size + x) * 4;
        writeGray(bImg.data, idx, 128 + grit * 42);
        // Acid-etched satin roughness (~88–114)
        writeGray(rImg.data, idx, 100 + grit * 26);
      }
    }

    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    return {
      bumpMap: finalizeTexture(bCanvas, { color: false, repeatX: 2, repeatY: 2 }),
      roughnessMap: finalizeTexture(rCanvas, { color: false, repeatX: 2, repeatY: 2 }),
    };
  });
}

/** 10. Micro-bead matte soft-touch finish (ANC headphone shells & headband) */
export function getMatteSoftTouchTextures(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  return cached('matte-soft-touch', () => {
    const size = 512;
    const [bCanvas, bCtx] = makeCanvas(size, size);
    const [rCanvas, rCtx] = makeCanvas(size, size);
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);

    const fine = createPeriodicNoise(128, 5101);
    const ultra = createPeriodicNoise(220, 5202);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const bead = (fine(u, v) - 0.5) * 0.5 + (ultra(u * 1.6, v * 1.6) - 0.5) * 0.5;
        const idx = (y * size + x) * 4;
        writeGray(bImg.data, idx, 128 + bead * 30);
        writeGray(rImg.data, idx, 134 + bead * 24);
      }
    }

    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    return {
      bumpMap: finalizeTexture(bCanvas, { color: false, repeatX: 2, repeatY: 2 }),
      roughnessMap: finalizeTexture(rCanvas, { color: false, repeatX: 2, repeatY: 2 }),
    };
  });
}

/** 11. Woven dark charcoal acoustic mesh fabric (inner headphone driver scrim) */
export function getAcousticMeshTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  return cached('acoustic-mesh', () => {
    const size = 256;
    const [cCanvas, cCtx] = makeCanvas(size, size);
    const [bCanvas, bCtx] = makeCanvas(size, size);

    cCtx.fillStyle = '#3B3730';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(0, 0, size, size);

    const step = 12;
    for (let y = 0; y < size; y += step) {
      const offset = ((y / step) % 2) * (step * 0.5);
      for (let x = -step; x < size + step; x += step) {
        const cx = x + offset;
        const cy = y;
        // Dark acoustic perforation
        cCtx.fillStyle = '#1E1B17';
        cCtx.beginPath();
        cCtx.arc(cx, cy, 3.2, 0, Math.PI * 2);
        cCtx.fill();

        bCtx.fillStyle = '#121212';
        bCtx.beginPath();
        bCtx.arc(cx, cy, 3.4, 0, Math.PI * 2);
        bCtx.fill();

        // Subtle woven fiber rim highlight
        cCtx.strokeStyle = 'rgba(116, 108, 94, 0.35)';
        cCtx.lineWidth = 1.2;
        cCtx.beginPath();
        cCtx.arc(cx, cy, 4.3, 0, Math.PI * 2);
        cCtx.stroke();

        bCtx.strokeStyle = '#C8C8C8';
        bCtx.lineWidth = 1.2;
        bCtx.beginPath();
        bCtx.arc(cx, cy, 4.3, 0, Math.PI * 2);
        bCtx.stroke();
      }
    }

    return {
      map: finalizeTexture(cCanvas, { color: true, repeatX: 2.5, repeatY: 3.0 }),
      bumpMap: finalizeTexture(bCanvas, { color: false, repeatX: 2.5, repeatY: 3.0 }),
    };
  });
}

