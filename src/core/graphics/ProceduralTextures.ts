import * as THREE from 'three';

export interface PbrTextureBundle {
  map: THREE.Texture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
}

export interface IndustrialTextureSet {
  concreteFloor: PbrTextureBundle;
  steelDockplate: PbrTextureBundle;
  coldStorageFrost: PbrTextureBundle;
  woodPallet: PbrTextureBundle;
  crateCardboard: PbrTextureBundle;
  hazardYellow: PbrTextureBundle;
  hazardRedWhite: PbrTextureBundle;
  dockDoor: PbrTextureBundle;
  brushedMetal: PbrTextureBundle;
}

let cachedTextures: IndustrialTextureSet | null = null;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Deterministic 2D integer hash mapped to [0, 1] with periodic domain support.
 */
function periodicHash2D(x: number, y: number, period: number, seed = 0): number {
  const px = ((x % period) + period) % period;
  const py = ((y % period) + period) % period;
  let h = (px * 374761393 + py * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

/**
 * Pure, Node-testable 3x3 wrap-around (toroidal/seamless) Sobel height-to-normal converter.
 * Follows OpenGL tangent-space convention (+X right, +Y up, +Z out).
 * A constant height field produces flat normal RGBA (128, 128, 255, 255).
 */
export function heightMapToNormalData(
  heightData: Float32Array | Uint8Array | number[],
  size: number,
  strength = 2.0
): Uint8Array {
  if (size <= 0) {
    return new Uint8Array(0);
  }

  let invScale = 1.0;
  if (heightData instanceof Uint8Array) {
    invScale = 1 / 255;
  } else {
    for (let i = 0; i < heightData.length; i++) {
      if ((heightData[i] ?? 0) > 1.0) {
        invScale = 1 / 255;
        break;
      }
    }
  }

  const out = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const ym1 = y === 0 ? size - 1 : y - 1;
    const yp1 = y === size - 1 ? 0 : y + 1;
    const rowTop = ym1 * size;
    const rowMid = y * size;
    const rowBot = yp1 * size;

    for (let x = 0; x < size; x++) {
      const xm1 = x === 0 ? size - 1 : x - 1;
      const xp1 = x === size - 1 ? 0 : x + 1;

      const tl = (heightData[rowTop + xm1] ?? 0) * invScale;
      const t = (heightData[rowTop + x] ?? 0) * invScale;
      const tr = (heightData[rowTop + xp1] ?? 0) * invScale;
      const l = (heightData[rowMid + xm1] ?? 0) * invScale;
      const r = (heightData[rowMid + xp1] ?? 0) * invScale;
      const bl = (heightData[rowBot + xm1] ?? 0) * invScale;
      const b = (heightData[rowBot + x] ?? 0) * invScale;
      const br = (heightData[rowBot + xp1] ?? 0) * invScale;

      const gx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const gy = (bl + 2 * b + br) - (tl + 2 * t + tr);

      const nx = -gx * strength;
      const ny = gy * strength;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + 1.0);

      const idx = (rowMid + x) * 4;
      out[idx] = Math.max(0, Math.min(255, Math.round((nx * invLen * 0.5 + 0.5) * 255)));
      out[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * invLen * 0.5 + 0.5) * 255)));
      out[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * invLen * 0.5 + 0.5) * 255)));
      out[idx + 3] = 255;
    }
  }

  return out;
}

function roughnessToRgbaData(roughness: Float32Array, size: number): Uint8Array {
  const total = size * size;
  const rgba = new Uint8Array(total * 4);
  for (let i = 0; i < total; i++) {
    const v = clampByte(clamp01(roughness[i] ?? 0.5) * 255);
    const idx = i * 4;
    rgba[idx] = v;
    rgba[idx + 1] = v;
    rgba[idx + 2] = v;
    rgba[idx + 3] = 255;
  }
  return rgba;
}

function tryCreateCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) {
    return null;
  }
  return [canvas, ctx];
}

function buildAlbedoMap(
  size: number,
  repeatX: number,
  repeatY: number,
  fallbackRgba: Uint8Array,
  drawCanvas: (ctx: CanvasRenderingContext2D, size: number) => void
): THREE.Texture {
  const surface = tryCreateCanvas(size);
  let tex: THREE.Texture;

  if (surface) {
    const [canvas, ctx] = surface;
    drawCanvas(ctx, size);
    tex = new THREE.CanvasTexture(canvas);
  } else {
    const dataTex = new THREE.DataTexture(
      fallbackRgba,
      size,
      size,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    dataTex.flipY = true;
    dataTex.magFilter = THREE.LinearFilter;
    dataTex.minFilter = THREE.LinearMipmapLinearFilter;
    dataTex.generateMipmaps = true;
    tex = dataTex;
  }

  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createLinearDataTexture(
  rgbaData: Uint8Array,
  size: number,
  repeatX: number,
  repeatY: number
): THREE.DataTexture {
  const tex = new THREE.DataTexture(
    rgbaData,
    size,
    size,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.flipY = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function assemblePbrBundle(
  size: number,
  repeatX: number,
  repeatY: number,
  normalStrength: number,
  heightData: Float32Array,
  roughnessData: Float32Array,
  fallbackRgba: Uint8Array,
  drawCanvas: (ctx: CanvasRenderingContext2D, size: number) => void
): PbrTextureBundle {
  const map = buildAlbedoMap(size, repeatX, repeatY, fallbackRgba, drawCanvas);
  const normalBytes = heightMapToNormalData(heightData, size, normalStrength);
  const roughnessBytes = roughnessToRgbaData(roughnessData, size);

  const normalMap = createLinearDataTexture(normalBytes, size, repeatX, repeatY);
  const roughnessMap = createLinearDataTexture(roughnessBytes, size, repeatX, repeatY);

  return {
    map,
    normalMap,
    roughnessMap,
  };
}

/**
 * 1. Concrete Floor: epoxy expansion joints, mineral micro-grain, subtle tire polish tracks (repeat 18x16)
 */
function buildConcreteFloorBundle(): PbrTextureBundle {
  const size = 512;
  const repeatX = 18;
  const repeatY = 16;
  const heightData = new Float32Array(size * size);
  const roughnessData = new Float32Array(size * size);
  const fallbackRgba = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const nx = (x / size) * Math.PI * 2;

      const grainFine = periodicHash2D(x, y, size, 11) - 0.5;
      const grainCoarse =
        periodicHash2D(x >> 1, y >> 1, size >> 1, 29) - 0.5;
      const epoxyWave =
        Math.sin(nx * 2 + Math.cos(ny * 2)) * 0.025 +
        Math.cos(ny * 3 - nx) * 0.02;

      // Dual longitudinal tire polish tracks
      const trackLeft = Math.exp(-Math.pow((x - 168) / 22, 2));
      const trackRight = Math.exp(-Math.pow((x - 344) / 22, 2));
      const tirePolish = clamp01(trackLeft + trackRight);

      // Expansion joints at slab edges and midpoint cross
      const borderX = Math.min(x, size - 1 - x);
      const borderY = Math.min(y, size - 1 - y);
      const midX = Math.abs(x - 256);
      const midY = Math.abs(y - 256);
      const isJoint = borderX <= 2 || borderY <= 2 || midX <= 1 || midY <= 1;

      let h = 0.56 + grainFine * 0.07 + grainCoarse * 0.05 + epoxyWave;
      h -= tirePolish * 0.025;
      let rough = 0.64 + grainFine * 0.08 + grainCoarse * 0.06 - tirePolish * 0.28;

      let r = 30 + grainFine * 14 + grainCoarse * 10 + tirePolish * 8;
      let g = 41 + grainFine * 16 + grainCoarse * 11 + tirePolish * 10;
      let b = 59 + grainFine * 18 + grainCoarse * 12 + tirePolish * 12;

      if (isJoint) {
        h = 0.14;
        rough = 0.89;
        r = 15;
        g = 23;
        b = 42;
      }

      heightData[idx] = clamp01(h);
      roughnessData[idx] = clamp01(rough);

      const p = idx * 4;
      fallbackRgba[p] = clampByte(r);
      fallbackRgba[p + 1] = clampByte(g);
      fallbackRgba[p + 2] = clampByte(b);
      fallbackRgba[p + 3] = 255;
    }
  }

  return assemblePbrBundle(
    size,
    repeatX,
    repeatY,
    1.85,
    heightData,
    roughnessData,
    fallbackRgba,
    (ctx, s) => {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, 0, s, s);

      // Subtle tire polish sheen bands
      for (const cx of [168, 344]) {
        const grad = ctx.createLinearGradient(cx - 32, 0, cx + 32, 0);
        grad.addColorStop(0, 'rgba(148, 163, 184, 0)');
        grad.addColorStop(0.5, 'rgba(148, 163, 184, 0.085)');
        grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - 32, 0, 64, s);
      }

      // Deterministic mineral epoxy grain
      for (let i = 0; i < 5200; i++) {
        const x = (i * 73) % s;
        const y = (i * 137 + Math.floor(i / 7) * 19) % s;
        ctx.fillStyle =
          i % 3 === 0 ? 'rgba(226, 232, 240, 0.04)' : 'rgba(2, 6, 23, 0.065)';
        ctx.fillRect(x, y, 2, 2);
      }

      // Epoxy expansion joints
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
      ctx.beginPath();
      ctx.moveTo(256, 0);
      ctx.lineTo(256, s);
      ctx.moveTo(0, 256);
      ctx.lineTo(s, 256);
      ctx.stroke();

      // Bevel highlight beside expansion joints
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
      ctx.lineWidth = 1;
      ctx.strokeRect(4.5, 4.5, s - 9, s - 9);
    }
  );
}

/**
 * 2. Steel Dockplate: raised diamond tread plate pattern, metallic low roughness on diamonds (repeat 4x4)
 */
function buildSteelDockplateBundle(): PbrTextureBundle {
  const size = 256;
  const repeatX = 4;
  const repeatY = 4;
  const cellSize = 32;
  const invSqrt2 = Math.SQRT1_2;

  const heightData = new Float32Array(size * size);
  const roughnessData = new Float32Array(size * size);
  const fallbackRgba = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const cellY = Math.floor(y / cellSize);
    const localV = ((y % cellSize) + 0.5) / cellSize * 2 - 1;

    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const cellX = Math.floor(x / cellSize);
      const localU = ((x % cellSize) + 0.5) / cellSize * 2 - 1;

      const alternate = (cellX + cellY) % 2 === 0 ? 1 : -1;
      const ru = (localU - alternate * localV) * invSqrt2;
      const rv = (alternate * localU + localV) * invSqrt2;

      const diamondMetric = Math.abs(ru) / 0.23 + Math.abs(rv) / 0.72;
      const lug = clamp01((1.0 - diamondMetric) * 2.8);
      const grit = (periodicHash2D(x, y, size, 53) - 0.5) * 0.05;

      const h = 0.36 + lug * 0.54 + grit * (1 - lug * 0.6);
      const rough = 0.64 - lug * 0.41 + grit * 0.8;

      heightData[idx] = clamp01(h);
      roughnessData[idx] = clamp01(rough);

      const baseShade = 74 + grit * 45 + lug * 78;
      const p = idx * 4;
      fallbackRgba[p] = clampByte(baseShade * 0.94);
      fallbackRgba[p + 1] = clampByte(baseShade);
      fallbackRgba[p + 2] = clampByte(baseShade * 1.1);
      fallbackRgba[p + 3] = 255;
    }
  }

  return assemblePbrBundle(
    size,
    repeatX,
    repeatY,
    2.6,
    heightData,
    roughnessData,
    fallbackRgba,
    (ctx, s) => {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, s, s);

      for (let i = 0; i < 1800; i++) {
        const x = (i * 59) % s;
        const y = (i * 97) % s;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.12)' : 'rgba(203,213,225,0.07)';
        ctx.fillRect(x, y, 2, 1);
      }

      const cells = s / cellSize;
      for (let cy = 0; cy < cells; cy++) {
        for (let cx = 0; cx < cells; cx++) {
          const centerX = cx * cellSize + cellSize * 0.5;
          const centerY = cy * cellSize + cellSize * 0.5;
          const angle = (cx + cy) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;

          ctx.save();
          ctx.translate(centerX, centerY);
          ctx.rotate(angle);

          // Bevel base shadow
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.moveTo(0, -11.5);
          ctx.lineTo(4.2, 0);
          ctx.lineTo(0, 11.5);
          ctx.lineTo(-4.2, 0);
          ctx.closePath();
          ctx.fill();

          // Burnished raised diamond tread
          ctx.fillStyle = '#94A3B8';
          ctx.beginPath();
          ctx.moveTo(0, -10.2);
          ctx.lineTo(3.3, 0);
          ctx.lineTo(0, 10.2);
          ctx.lineTo(-3.3, 0);
          ctx.closePath();
          ctx.fill();

          // Specular crown highlight
          ctx.fillStyle = '#CBD5E1';
          ctx.beginPath();
          ctx.moveTo(0, -7.2);
          ctx.lineTo(1.6, 0);
          ctx.lineTo(0, 7.2);
          ctx.lineTo(-1.6, 0);
          ctx.closePath();
          ctx.fill();

          ctx.restore();
        }
      }
    }
  );
}

/**
 * 3. Cold Storage Frost: crystalline specular frost micro-facets, low roughness icy patches (repeat 8x8)
 */
function buildColdStorageFrostBundle(): PbrTextureBundle {
  const size = 256;
  const repeatX = 8;
  const repeatY = 8;

  // Deterministic 8x8 toroidal cellular grid for seamless Voronoi ice facets
  const gridN = 8;
  const cellSpan = size / gridN;
  const seedsX = new Float32Array(gridN * gridN);
  const seedsY = new Float32Array(gridN * gridN);
  for (let gy = 0; gy < gridN; gy++) {
    for (let gx = 0; gx < gridN; gx++) {
      const ci = gy * gridN + gx;
      seedsX[ci] = (gx + 0.15 + periodicHash2D(gx, gy, gridN, 101) * 0.7) * cellSpan;
      seedsY[ci] = (gy + 0.15 + periodicHash2D(gx, gy, gridN, 211) * 0.7) * cellSpan;
    }
  }

  const heightData = new Float32Array(size * size);
  const roughnessData = new Float32Array(size * size);
  const fallbackRgba = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const wy = (y / size) * Math.PI * 2;
    const baseCy = Math.floor(y / cellSpan);
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const wx = (x / size) * Math.PI * 2;
      const baseCx = Math.floor(x / cellSpan);

      let d1 = 1e9;
      let d2 = 1e9;
      for (let oy = -1; oy <= 1; oy++) {
        const ncy = (baseCy + oy + gridN) % gridN;
        for (let ox = -1; ox <= 1; ox++) {
          const ncx = (baseCx + ox + gridN) % gridN;
          const ci = ncy * gridN + ncx;
          let dx = Math.abs(x - (seedsX[ci] ?? 0));
          let dy = Math.abs(y - (seedsY[ci] ?? 0));
          if (dx > size * 0.5) dx = size - dx;
          if (dy > size * 0.5) dy = size - dy;
          const distSq = dx * dx + dy * dy;
          if (distSq < d1) {
            d2 = d1;
            d1 = distSq;
          } else if (distSq < d2) {
            d2 = distSq;
          }
        }
      }

      const f1 = Math.sqrt(d1) / cellSpan;
      const f2 = Math.sqrt(d2) / cellSpan;
      const ridge = clamp01(1 - (f2 - f1) * 2.4);
      const microCrystal = (periodicHash2D(x, y, size, 307) - 0.5) * 0.14;
      const glazePatch =
        0.5 +
        0.5 *
          Math.sin(wx * 2 + Math.sin(wy * 2)) *
          Math.cos(wy * 2 - Math.cos(wx));

      // Low-roughness icy glaze patches vs feathery frost ridges
      const h = 0.42 + ridge * 0.36 + microCrystal * (0.4 + ridge * 0.6);
      const rough = clamp01(
        0.16 + (1 - glazePatch) * 0.24 + ridge * 0.36 + Math.abs(microCrystal) * 0.4
      );

      heightData[idx] = clamp01(h);
      roughnessData[idx] = rough;

      const r = 186 + ridge * 54 + glazePatch * 12;
      const g = 230 + ridge * 22 + glazePatch * 4;
      const b = 250 + ridge * 5;
      const p = idx * 4;
      fallbackRgba[p] = clampByte(r);
      fallbackRgba[p + 1] = clampByte(g);
      fallbackRgba[p + 2] = clampByte(b);
      fallbackRgba[p + 3] = 255;
    }
  }

  return assemblePbrBundle(
    size,
    repeatX,
    repeatY,
    2.25,
    heightData,
    roughnessData,
    fallbackRgba,
    (ctx, s) => {
      const img = ctx.createImageData(s, s);
      img.data.set(fallbackRgba);
      ctx.putImageData(img, 0, 0);

      // Subtle frost crystal veins overlay
      ctx.strokeStyle = 'rgba(240, 249, 255, 0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 61) % s);
        const sy = ((i * 89) % s);
        const angle = ((i * 47) % 360) * (Math.PI / 180);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(angle) * 18, sy + Math.sin(angle) * 18);
        ctx.stroke();
      }
    }
  );
}

/**
 * 4. Wood Pallet: parallel timber slats, wood grain height & roughness variation
 */
function buildWoodPalletBundle(): PbrTextureBundle {
  const size = 256;
  const repeatX = 1;
  const repeatY = 1;
  const slatCount = 5;
  const slatSpan = size / slatCount;

  const heightData = new Float32Array(size * size);
  const roughnessData = new Float32Array(size * size);
  const fallbackRgba = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const row = Math.min(slatCount - 1, Math.floor(y / slatSpan));
    const localY = y - row * slatSpan;
    const isGap = localY < 3.5 || localY > slatSpan - 1.5;

    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const fiberWave =
        Math.sin((localY * 0.65) + Math.sin((x / size) * Math.PI * 4 + row * 1.7) * 2.2) *
        0.5 +
        0.5;
      const fineStreak = periodicHash2D(x >> 2, y, size, 401 + row * 17) - 0.5;

      if (isGap) {
        heightData[idx] = 0.08;
        roughnessData[idx] = 0.95;
        const p = idx * 4;
        fallbackRgba[p] = 15;
        fallbackRgba[p + 1] = 23;
        fallbackRgba[p + 2] = 42;
        fallbackRgba[p + 3] = 255;
      } else {
        const edgeBevel = Math.min(
          1,
          Math.min(localY - 3.5, slatSpan - 1.5 - localY) / 3.0
        );
        const h = 0.52 + edgeBevel * 0.18 + fiberWave * 0.1 + fineStreak * 0.08;
        const rough = 0.82 - fiberWave * 0.12 + fineStreak * 0.08;

        heightData[idx] = clamp01(h);
        roughnessData[idx] = clamp01(rough);

        const evenTone = row % 2 === 0 ? 1.0 : 0.88;
        const r = (154 - fiberWave * 24 + fineStreak * 18) * evenTone;
        const g = (77 - fiberWave * 16 + fineStreak * 10) * evenTone;
        const b = (22 - fiberWave * 8 + fineStreak * 6) * evenTone;
        const p = idx * 4;
        fallbackRgba[p] = clampByte(r);
        fallbackRgba[p + 1] = clampByte(g);
        fallbackRgba[p + 2] = clampByte(b);
        fallbackRgba[p + 3] = 255;
      }
    }
  }

  return assemblePbrBundle(
    size,
    repeatX,
    repeatY,
    2.1,
    heightData,
    roughnessData,
    fallbackRgba,
    (ctx, s) => {
      ctx.fillStyle = '#92400E';
      ctx.fillRect(0, 0, s, s);

      for (let row = 0; row < 5; row++) {
        const y = Math.round(row * slatSpan);
        const h = Math.round(slatSpan);
        ctx.fillStyle = row % 2 === 0 ? '#9A4D16' : '#853D0E';
        ctx.fillRect(0, y + 4, s, h - 5);

        // Inter-slat shadow gap
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.fillRect(0, y, s, 4);

        // Wood grain lines
        ctx.strokeStyle = 'rgba(55, 24, 5, 0.28)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 7; g++) {
          ctx.beginPath();
          const gy = y + 8 + g * 6;
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(85, gy + (row % 2 === 0 ? 2 : -2), 170, gy - 2, s, gy + 1);
          ctx.stroke();
        }

        // Fastener nail heads at stringer positions
        ctx.fillStyle = '#334155';
        for (const nx of [20, 128, 236]) {
          ctx.beginPath();
          ctx.arc(nx, y + 14, 2.2, 0, Math.PI * 2);
          ctx.arc(nx, y + h - 10, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  );
}

/**
 * 5. Crate Cardboard: corrugated industrial crate with straps, shipping barcode label & arrows
 */
function buildCrateCardboardBundle(): PbrTextureBundle {
  const size = 256;
  const repeatX = 1;
  const repeatY = 1;

  const heightData = new Float32Array(size * size);
  const roughnessData = new Float32Array(size * size);
  const fallbackRgba = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const flute = Math.sin((x / size) * Math.PI * 2 * 64) * 0.035;
      const fiber = (periodicHash2D(x, y, size, 509) - 0.5) * 0.05;

      const onBorder = x < 13 || x >= size - 13 || y < 13 || y >= size - 13;
      const onStrap = (x >= 62 && x < 74) || (x >= 182 && x < 194);
      const onLabel = x >= 92 && x < 164 && y >= 46 && y < 90;

      let h = 0.48 + flute + fiber;
      let rough = 0.85 + fiber * 0.5;
      let r = 226 + fiber * 20;
      let g = 232 + fiber * 20;
      let b = 240 + fiber * 20;

      if (onBorder) {
        h = 0.62 + fiber * 0.4;
        rough = 0.78;
        r = 160;
        g = 170;
        b = 184;
      }

      if (onLabel) {
        h = 0.56;
        rough = 0.42;
        r = 252;
        g = 252;
        b = 253;
      }

      if (onStrap) {
        const strapEdge =
          Math.min(
            x >= 62 && x < 74 ? Math.min(x - 62, 73 - x) : Math.min(x - 182, 193 - x),
            3
          ) / 3;
        h = 0.76 + strapEdge * 0.1;
        rough = 0.31;
        r = 30;
        g = 41;
        b = 59;
      }

      heightData[idx] = clamp01(h);
      roughnessData[idx] = clamp01(rough);

      const p = idx * 4;
      fallbackRgba[p] = clampByte(r);
      fallbackRgba[p + 1] = clampByte(g);
      fallbackRgba[p + 2] = clampByte(b);
      fallbackRgba[p + 3] = 255;
    }
  }

  return assemblePbrBundle(
    size,
    repeatX,
    repeatY,
    1.95,
    heightData,
    roughnessData,
    fallbackRgba,
    (ctx, s) => {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(0, 0, s, s);

      // Subtle vertical corrugated fluting lines
      ctx.fillStyle = 'rgba(100, 116, 139, 0.08)';
      for (let x = 0; x < s; x += 4) {
        ctx.fillRect(x, 0, 2, s);
      }

      // Reinforced perimeter frame
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, s - 16, s - 16);

      // Polypropylene tension straps
      ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
      ctx.fillRect(62, 0, 12, s);
      ctx.fillRect(182, 0, 12, s);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.fillRect(65, 0, 2, s);
      ctx.fillRect(185, 0, 2, s);

      // Shipping barcode label
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(92, 46, 72, 44);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(92.5, 46.5, 71, 43);

      ctx.fillStyle = '#0F172A';
      for (let b = 0; b < 14; b++) {
        const bw = b % 3 === 0 ? 3 : 1.5;
        ctx.fillRect(98 + b * 4.2, 54, bw, 22);
      }
      ctx.fillRect(98, 80, 48, 4);

      // Dual "This Side Up" orientation arrows + baseline
      ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
      ctx.fillRect(102, 188, 52, 5);
      for (const ax of [115, 141]) {
        ctx.beginPath();
        ctx.moveTo(ax - 3, 183);
        ctx.lineTo(ax - 3, 163);
        ctx.lineTo(ax - 10, 163);
        ctx.lineTo(ax, 149);
        ctx.lineTo(ax + 10, 163);
        ctx.lineTo(ax + 3, 163);
        ctx.lineTo(ax + 3, 183);
        ctx.closePath();
        ctx.fill();
      }
    }
  );
}

/**
 * 6 & 7. Hazard Stripes: OSHA Yellow/Black & Emergency Red/White with paint-coat roughness
 */
function buildHazardStripeBundle(
  colorA: string,
  colorB: string,
  rgbA: [number, number, number],
  rgbB: [number, number, number],
  repeatX: number,
  repeatY: number,
  roughA: number,
  roughB: number
): PbrTextureBundle {
  const size = 256;
  const period = 64; // Divides 256 evenly for 100% seamless diagonal wrap
  const half = period / 2;

  const heightData = new Float32Array(size * size);
  const roughnessData = new Float32Array(size * size);
  const fallbackRgba = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const diag = (x + y) % period;
      const isStripeB = diag < half;

      // Smooth paint coat edge transition
      const distToEdge = Math.min(
        diag,
        Math.abs(diag - half),
        period - diag
      );
      const coatProfile = clamp01(distToEdge / 2.5);
      const orangePeel = (periodicHash2D(x, y, size, 613) - 0.5) * 0.04;

      const h = (isStripeB ? 0.5 : 0.56 * coatProfile + 0.5 * (1 - coatProfile)) + orangePeel;
      const rough = (isStripeB ? roughB : roughA) + orangePeel * 0.9;

      heightData[idx] = clamp01(h);
      roughnessData[idx] = clamp01(rough);

      const src = isStripeB ? rgbB : rgbA;
      const p = idx * 4;
      fallbackRgba[p] = clampByte(src[0] + orangePeel * 50);
      fallbackRgba[p + 1] = clampByte(src[1] + orangePeel * 50);
      fallbackRgba[p + 2] = clampByte(src[2] + orangePeel * 50);
      fallbackRgba[p + 3] = 255;
    }
  }

  return assemblePbrBundle(
    size,
    repeatX,
    repeatY,
    1.45,
    heightData,
    roughnessData,
    fallbackRgba,
    (ctx, s) => {
      ctx.fillStyle = colorA;
      ctx.fillRect(0, 0, s, s);

      ctx.fillStyle = colorB;
      const stripeW = half;
      for (let i = -s; i < s * 2; i += stripeW * 2) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + stripeW, 0);
        ctx.lineTo(i + stripeW - s, s);
        ctx.lineTo(i - s, s);
        ctx.closePath();
        ctx.fill();
      }

      // Subtle industrial paint wear speckles
      for (let i = 0; i < 900; i++) {
        const x = (i * 83) % s;
        const y = (i * 131) % s;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.fillRect(x, y, 2, 2);
      }
    }
  );
}

/**
 * 8. Dock Door: ribbed sectional roll-up steel door with upper vision panels
 */
function buildDockDoorBundle(): PbrTextureBundle {
  const size = 256;
  const repeatX = 1;
  const repeatY = 1;
  const sectionH = 32; // 8 sections -> exact modulo 256 wrap

  const heightData = new Float32Array(size * size);
  const roughnessData = new Float32Array(size * size);
  const fallbackRgba = new Uint8Array(size * size * 4);

  const isVisionWindow = (x: number, y: number): { pane: boolean; frame: boolean } => {
    if (y < 40 || y >= 58) return { pane: false, frame: false };
    for (let wx = 22; wx < 230; wx += 54) {
      if (x >= wx && x < wx + 40) {
        const inner = x >= wx + 3 && x < wx + 37 && y >= 43 && y < 55;
        return { pane: inner, frame: !inner };
      }
    }
    return { pane: false, frame: false };
  };

  for (let y = 0; y < size; y++) {
    const localY = y % sectionH;
    const isSeam = localY >= sectionH - 5;
    const isRib = !isSeam && (localY === 8 || localY === 9 || localY === 18 || localY === 19);

    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const win = isVisionWindow(x, y);
      const grain = (periodicHash2D(x, y, size, 733) - 0.5) * 0.03;

      let h = 0.58 + grain;
      let rough = 0.46 + grain * 0.8;
      let r = 71;
      let g = 85;
      let b = 105;

      if (isRib) {
        h = 0.72 + grain;
        rough = 0.4;
        r = 100;
        g = 116;
        b = 139;
      } else if (isSeam) {
        h = 0.16;
        rough = 0.76;
        r = 30;
        g = 41;
        b = 59;
      }

      if (win.frame) {
        h = 0.28;
        rough = 0.88;
        r = 15;
        g = 23;
        b = 42;
      } else if (win.pane) {
        h = 0.52;
        rough = 0.12;
        r = 14;
        g = 165;
        b = 233;
      }

      heightData[idx] = clamp01(h);
      roughnessData[idx] = clamp01(rough);

      const p = idx * 4;
      fallbackRgba[p] = clampByte(r);
      fallbackRgba[p + 1] = clampByte(g);
      fallbackRgba[p + 2] = clampByte(b);
      fallbackRgba[p + 3] = 255;
    }
  }

  return assemblePbrBundle(
    size,
    repeatX,
    repeatY,
    2.35,
    heightData,
    roughnessData,
    fallbackRgba,
    (ctx, s) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, s, s);

      for (let y = 0; y < s; y += sectionH) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, y, s, sectionH - 5);

        // Stiffening ribs
        ctx.fillStyle = '#64748B';
        ctx.fillRect(0, y + 8, s, 2);
        ctx.fillRect(0, y + 18, s, 2);

        // Recessed panel joint
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(0, y + sectionH - 5, s, 5);
      }

      // Upper vision panels with dark EPDM gaskets
      for (let wx = 22; wx < 230; wx += 54) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(wx, 40, 40, 18);

        const glassGrad = ctx.createLinearGradient(wx, 43, wx + 34, 55);
        glassGrad.addColorStop(0, '#0284C7');
        glassGrad.addColorStop(0.5, '#38BDF8');
        glassGrad.addColorStop(1, '#0EA5E9');
        ctx.fillStyle = glassGrad;
        ctx.fillRect(wx + 3, 43, 34, 12);
      }
    }
  );
}

/**
 * 9. Brushed Metal: anisotropic brushed steel for mast rails, forks, chassis accents
 */
function buildBrushedMetalBundle(): PbrTextureBundle {
  const size = 256;
  const repeatX = 2;
  const repeatY = 2;

  const heightData = new Float32Array(size * size);
  const roughnessData = new Float32Array(size * size);
  const fallbackRgba = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const rowSeedA = periodicHash2D(0, y, size, 857) - 0.5;
    const rowSeedB = periodicHash2D(1, y >> 1, size >> 1, 911) - 0.5;
    const phase1 = periodicHash2D(2, y, size, 947) * Math.PI * 2;
    const phase2 = periodicHash2D(3, y, size, 977) * Math.PI * 2;

    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const u = (x / size) * Math.PI * 2;

      // Seamless horizontal anisotropic brush grooves
      const brush =
        rowSeedA * 0.16 +
        rowSeedB * 0.08 +
        Math.sin(u * 3 + phase1) * 0.045 +
        Math.cos(u * 7 + phase2) * 0.03 +
        (periodicHash2D(x >> 3, y, size, 991) - 0.5) * 0.07;

      const h = 0.5 + brush;
      const rough = 0.33 - brush * 0.35;

      heightData[idx] = clamp01(h);
      roughnessData[idx] = clamp01(rough);

      const lum = 158 + brush * 155;
      const p = idx * 4;
      fallbackRgba[p] = clampByte(lum * 0.95);
      fallbackRgba[p + 1] = clampByte(lum * 0.98);
      fallbackRgba[p + 2] = clampByte(lum * 1.04);
      fallbackRgba[p + 3] = 255;
    }
  }

  return assemblePbrBundle(
    size,
    repeatX,
    repeatY,
    1.6,
    heightData,
    roughnessData,
    fallbackRgba,
    (ctx, s) => {
      const img = ctx.createImageData(s, s);
      img.data.set(fallbackRgba);
      ctx.putImageData(img, 0, 0);
    }
  );
}

export function getIndustrialTextures(): IndustrialTextureSet {
  if (!cachedTextures) {
    cachedTextures = {
      concreteFloor: buildConcreteFloorBundle(),
      steelDockplate: buildSteelDockplateBundle(),
      coldStorageFrost: buildColdStorageFrostBundle(),
      woodPallet: buildWoodPalletBundle(),
      crateCardboard: buildCrateCardboardBundle(),
      hazardYellow: buildHazardStripeBundle(
        '#F59E0B',
        '#0F172A',
        [245, 158, 11],
        [15, 23, 42],
        6,
        1,
        0.36,
        0.48
      ),
      hazardRedWhite: buildHazardStripeBundle(
        '#DC2626',
        '#F8FAFC',
        [220, 38, 38],
        [248, 250, 252],
        3,
        3,
        0.38,
        0.44
      ),
      dockDoor: buildDockDoorBundle(),
      brushedMetal: buildBrushedMetalBundle(),
    };
  }
  return cachedTextures;
}

export function disposeIndustrialTextures(): void {
  if (!cachedTextures) {
    return;
  }
  const bundles = Object.values(cachedTextures) as PbrTextureBundle[];
  for (const bundle of bundles) {
    bundle.map.dispose();
    bundle.normalMap.dispose();
    bundle.roughnessMap.dispose();
  }
  cachedTextures = null;
}
