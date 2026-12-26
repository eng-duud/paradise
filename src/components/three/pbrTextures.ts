import * as THREE from 'three';

/** Deterministic PRNG (Mulberry32) so procedural textures look identical across renders */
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

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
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

/** Smooth periodic 2D value noise for organic stone & leather grain */
function createPeriodicNoise(gridSize: number, seed: number) {
  const rng = mulberry32(seed);
  const grid = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();

  const sample = (u: number, v: number) => {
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

  return (u: number, v: number) => sample(u, v);
}

/** 1. Polished olive-jade serpentine stone (perfume spherical cap) */
export function getJadeStoneTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const key = 'jade';
  if (cache.has(key)) return cache.get(key) as { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };

  const size = 512;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);
  const cImg = cCtx.createImageData(size, size);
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
      // Subtle pale-sage serpentine mineral veins
      const warp = n2(u + 0.3, v + 0.7) * 0.18 + n3(u, v) * 0.06;
      const veinSignal = Math.abs(Math.sin((u * 3.0 + v * 1.4 + warp) * Math.PI * 2));
      const vein = Math.pow(Math.max(0, 1 - veinSignal * 5.2), 2.4);

      const darkVein = Math.pow(Math.max(0, 1 - Math.abs(Math.sin((v * 2.2 - u * 1.5 + warp * 1.2) * Math.PI * 2)) * 6.0), 2.0);

      // Blend deep olive jade tones matching 01-paradise-sands-perfume.jpg
      let r = 46 + base * 42;
      let g = 60 + base * 50;
      let b = 26 + base * 22;

      r = r * (1 - darkVein * 0.35) + 28 * darkVein * 0.35;
      g = g * (1 - darkVein * 0.35) + 38 * darkVein * 0.35;
      b = b * (1 - darkVein * 0.35) + 15 * darkVein * 0.35;

      r = r + vein * (148 - r) * 0.52;
      g = g + vein * (162 - g) * 0.52;
      b = b + vein * (104 - b) * 0.52;

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      cImg.data[idx + 3] = 255;

      // Very smooth polished stone (roughness ~0.12 - 0.24)
      const rough = Math.round(30 + base * 22 + vein * 20);
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const result = {
    map: finalizeTexture(cCanvas, { color: true }),
    roughnessMap: finalizeTexture(rCanvas, { color: false }),
  };
  cache.set(key, result);
  return result;
}

/** 2. Brushed champagne-gold metal (horizontal collar or radial lid/case) */
export function getBrushedMetalTextures(
  mode: 'horizontal' | 'radial'
): { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const key = `brushed-${mode}`;
  if (cache.has(key)) {
    return cache.get(key) as { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  }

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
      bCtx.strokeStyle = `rgba(${shade},${shade},${shade},0.45)`;
      bCtx.lineWidth = 1.2;
      bCtx.beginPath();
      bCtx.moveTo(cx, cy);
      bCtx.lineTo(cx + Math.cos(angle) * size * 0.72, cy + Math.sin(angle) * size * 0.72);
      bCtx.stroke();

      rCtx.strokeStyle = `rgba(${rough},${rough},${rough},0.55)`;
      rCtx.lineWidth = 1.2;
      rCtx.beginPath();
      rCtx.moveTo(cx, cy);
      rCtx.lineTo(cx + Math.cos(angle) * size * 0.72, cy + Math.sin(angle) * size * 0.72);
      rCtx.stroke();
    }
    // Concentric fine lathe rings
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

  const result = {
    bumpMap: finalizeTexture(bCanvas, { color: false }),
    roughnessMap: finalizeTexture(rCanvas, { color: false }),
  };
  cache.set(key, result);
  return result;
}

/** 3. Deep olive metallic radial sunburst watch dial */
export function getWatchDialTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const key = 'watch-dial';
  if (cache.has(key)) return cache.get(key) as { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };

  const size = 1024;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const rng = mulberry32(707);

  // Subtle angular noise table for radial sunburst brushing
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

      // Iconic two-lobed metallic sunburst sheen matching 06-olive-classic-watch.jpg
      const sunburst = Math.pow(Math.abs(Math.cos(angle - 0.55)), 1.65) * 0.65 +
        Math.pow(Math.abs(Math.cos(angle - 0.55 + Math.PI * 0.5)), 6.0) * 0.14;
      const vignette = Math.max(0, 1 - Math.pow(rDist, 2.2) * 0.36);

      const lum = Math.max(0, Math.min(1, 0.28 + sunburst * 0.58 + fineBrush)) * vignette;
      const cr = Math.round(28 + lum * 56);
      const cg = Math.round(44 + lum * 68);
      const cb = Math.round(23 + lum * 40);

      const idx = (y * size + x) * 4;
      cImg.data[idx] = cr;
      cImg.data[idx + 1] = cg;
      cImg.data[idx + 2] = cb;
      cImg.data[idx + 3] = 255;

      const rough = Math.round(62 + (1 - sunburst) * 42 + fineBrush * 120);
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;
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

  const result = {
    map: finalizeTexture(cCanvas, { color: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
    roughnessMap: finalizeTexture(rCanvas, { color: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
  };
  cache.set(key, result);
  return result;
}

/** 4. Pebbled cognac leather strap with fine perimeter stitching */
export function getCognacLeatherTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const key = 'cognac-leather';
  if (cache.has(key)) {
    return cache.get(key) as {
      map: THREE.CanvasTexture;
      bumpMap: THREE.CanvasTexture;
      roughnessMap: THREE.CanvasTexture;
    };
  }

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
      const p = pebble(u, v);
      const grain = Math.sin(p * Math.PI * 0.95) * 0.7 + micro(u, v) * 0.3;

      // Subtle warm leather variation (#8A5128 -> #B57644)
      const r = Math.round(126 + m * 36 + grain * 26);
      const g = Math.round(74 + m * 24 + grain * 19);
      const b = Math.round(38 + m * 14 + grain * 11);

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, r);
      cImg.data[idx + 1] = Math.min(255, g);
      cImg.data[idx + 2] = Math.min(255, b);
      cImg.data[idx + 3] = 255;

      const bh = Math.round(90 + grain * 115);
      bImg.data[idx] = bh;
      bImg.data[idx + 1] = bh;
      bImg.data[idx + 2] = bh;
      bImg.data[idx + 3] = 255;

      // Natural satin-matte leather (roughness ~0.58 - 0.80)
      const rr = Math.round(150 + (1 - grain) * 52);
      rImg.data[idx] = rr;
      rImg.data[idx + 1] = rr;
      rImg.data[idx + 2] = rr;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle cream-tan saddle stitching lines along both edges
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

  const result = {
    map: finalizeTexture(cCanvas, { color: true, repeatX: 1, repeatY: 2 }),
    bumpMap: finalizeTexture(bCanvas, { color: false, repeatX: 1, repeatY: 2 }),
    roughnessMap: finalizeTexture(rCanvas, { color: false, repeatX: 1, repeatY: 2 }),
  };
  cache.set(key, result);
  return result;
}

/** 5. Soft sand-beige lambskin ear cushion with subtle radial compression creases */
export function getEarCushionTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const key = 'ear-cushion';
  if (cache.has(key)) {
    return cache.get(key) as {
      map: THREE.CanvasTexture;
      bumpMap: THREE.CanvasTexture;
      roughnessMap: THREE.CanvasTexture;
    };
  }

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
      // Soft radial wrinkle folds along cushion inner edge
      const crease =
        Math.sin(u * Math.PI * 2 * 22 + creaseNoise(u, v) * 3.8) * 0.5 +
        Math.sin(u * Math.PI * 2 * 39 + creaseNoise(v, u) * 2.5) * 0.35;
      const edgeMask = Math.pow(Math.sin(v * Math.PI), 0.7);
      const wrinkle = crease * 0.5 * edgeMask;
      const micro = (fine(u, v) - 0.5) * 0.14;

      const shade = 1 + wrinkle * 0.08 + micro * 0.08;
      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(209 * shade)));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(197 * shade)));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(179 * shade)));
      cImg.data[idx + 3] = 255;

      const bh = Math.min(255, Math.max(0, Math.round(128 + wrinkle * 72 + micro * 48)));
      bImg.data[idx] = bh;
      bImg.data[idx + 1] = bh;
      bImg.data[idx + 2] = bh;
      bImg.data[idx + 3] = 255;

      const rr = Math.min(255, Math.max(0, Math.round(162 - wrinkle * 20 + micro * 25)));
      rImg.data[idx] = rr;
      rImg.data[idx + 1] = rr;
      rImg.data[idx + 2] = rr;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const result = {
    map: finalizeTexture(cCanvas, { color: true }),
    bumpMap: finalizeTexture(bCanvas, { color: false }),
    roughnessMap: finalizeTexture(rCanvas, { color: false }),
  };
  cache.set(key, result);
  return result;
}

/** 6. Authentic porous natural travertine limestone (candle vessel) */
export function getTravertineTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const key = 'travertine';
  if (cache.has(key)) {
    return cache.get(key) as {
      map: THREE.CanvasTexture;
      bumpMap: THREE.CanvasTexture;
      roughnessMap: THREE.CanvasTexture;
    };
  }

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
      // Stretched horizontal sediment layers characteristic of travertine
      const bed = strata(u * 0.35, v * 2.2) * 0.55 + mid(u * 0.7, v * 3.8) * 0.3 + bandShift;
      const micro = pores(u * 1.4, v * 1.4);

      let r = 198 + bed * 44 - (micro - 0.5) * 20;
      let g = 178 + bed * 42 - (micro - 0.5) * 20;
      let b = 148 + bed * 38 - (micro - 0.5) * 18;
      let bump = 175 + bed * 36 - (micro - 0.5) * 26;
      let rough = 158 + (1 - bed) * 35;

      // Tiny limestone pores
      if (micro > 0.79 && mid(u * 1.8, v * 2.6) > 0.42) {
        const depth = Math.min(1, (micro - 0.79) / 0.19);
        r *= 1 - depth * 0.44;
        g *= 1 - depth * 0.45;
        b *= 1 - depth * 0.46;
        bump = 24 + (1 - depth) * 70;
        rough = 225;
      }

      const idx = (y * width + x) * 4;
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      cImg.data[idx + 3] = 255;

      const bh = Math.min(255, Math.max(0, Math.round(bump)));
      bImg.data[idx] = bh;
      bImg.data[idx + 1] = bh;
      bImg.data[idx + 2] = bh;
      bImg.data[idx + 3] = 255;

      const rr = Math.min(255, Math.max(0, Math.round(rough)));
      rImg.data[idx] = rr;
      rImg.data[idx + 1] = rr;
      rImg.data[idx + 2] = rr;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Add characteristic horizontal travertine clefts/cavities
  const rng = mulberry32(1616);
  for (let i = 0; i < 160; i++) {
    const cx = rng() * width;
    const cy = rng() * height;
    const rw = 3 + rng() * 16;
    const rh = 1 + rng() * 2.8;
    const alpha = 0.28 + rng() * 0.42;

    cCtx.fillStyle = `rgba(98, 79, 56, ${alpha})`;
    cCtx.beginPath();
    cCtx.ellipse(cx, cy, rw, rh, (rng() - 0.5) * 0.14, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = `rgba(22, 22, 22, ${Math.min(1, alpha + 0.2)})`;
    bCtx.beginPath();
    bCtx.ellipse(cx, cy, rw, rh, (rng() - 0.5) * 0.14, 0, Math.PI * 2);
    bCtx.fill();

    rCtx.fillStyle = 'rgba(240, 240, 240, 0.85)';
    rCtx.beginPath();
    rCtx.ellipse(cx, cy, rw, rh, (rng() - 0.5) * 0.14, 0, Math.PI * 2);
    rCtx.fill();
  }

  const result = {
    map: finalizeTexture(cCanvas, { color: true }),
    bumpMap: finalizeTexture(bCanvas, { color: false }),
    roughnessMap: finalizeTexture(rCanvas, { color: false }),
  };
  cache.set(key, result);
  return result;
}

/** 7. Warm-sand smooth box calfskin leather (crossbody bag matching 09-everyday-crossbody-bag.jpg) */
export function getSandCalfskinTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const key = 'sand-calfskin';
  if (cache.has(key)) {
    return cache.get(key) as {
      map: THREE.CanvasTexture;
      bumpMap: THREE.CanvasTexture;
      roughnessMap: THREE.CanvasTexture;
    };
  }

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
      // Smooth fine box-calf micro-pebble grain (subtle, luxury satin finish)
      const warmth = (macro(u, v) - 0.5) * 14 + (mid(u, v) - 0.5) * 6;
      const pebble = Math.sin(fine(u * 1.4, v * 1.4) * Math.PI);
      const pore = micro(u * 1.8, v * 1.8);
      const grain = (pebble - 0.5) * 0.55 + (pore - 0.5) * 0.45;

      const r = 208 + warmth + grain * 7;
      const g = 183 + warmth * 0.92 + grain * 6.5;
      const b = 154 + warmth * 0.8 + grain * 6;

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      cImg.data[idx + 3] = 255;

      // Gentle micro-bump so sheen breaks naturally across curved flap
      const bh = Math.min(255, Math.max(0, Math.round(128 + grain * 42 + (mid(u, v) - 0.5) * 16)));
      bImg.data[idx] = bh;
      bImg.data[idx + 1] = bh;
      bImg.data[idx + 2] = bh;
      bImg.data[idx + 3] = 255;

      // Satin calfskin roughness (~135-165 greyscale)
      const rr = Math.min(255, Math.max(0, Math.round(150 - grain * 18 + (macro(u, v) - 0.5) * 16)));
      rImg.data[idx] = rr;
      rImg.data[idx + 1] = rr;
      rImg.data[idx + 2] = rr;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const result = {
    map: finalizeTexture(cCanvas, { color: true, repeatX: 1.5, repeatY: 1.5 }),
    bumpMap: finalizeTexture(bCanvas, { color: false, repeatX: 1.5, repeatY: 1.5 }),
    roughnessMap: finalizeTexture(rCanvas, { color: false, repeatX: 1.5, repeatY: 1.5 }),
  };
  cache.set(key, result);
  return result;
}

/** 8. Smooth matte natural river-stone / limestone pebble textures */
export function getRiverPebbleTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const key = 'river-pebble';
  if (cache.has(key)) {
    return cache.get(key) as {
      map: THREE.CanvasTexture;
      bumpMap: THREE.CanvasTexture;
      roughnessMap: THREE.CanvasTexture;
    };
  }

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
      cImg.data[idx] = cVal;
      cImg.data[idx + 1] = Math.max(145, cVal - 2);
      cImg.data[idx + 2] = Math.max(140, cVal - 6);
      cImg.data[idx + 3] = 255;

      const bVal = Math.min(255, Math.max(0, Math.round(128 + (mid(u, v) - 0.5) * 52 + (mineral - 0.5) * 34)));
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      // River-worn matte-to-satin stone roughness (~155–210)
      const rVal = Math.min(210, Math.max(155, Math.round(182 + (mottle(u, v) - 0.5) * 34 + (mineral - 0.5) * 20)));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const result = {
    map: finalizeTexture(cCanvas, { color: true }),
    bumpMap: finalizeTexture(bCanvas, { color: false }),
    roughnessMap: finalizeTexture(rCanvas, { color: false }),
  };
  cache.set(key, result);
  return result;
}


