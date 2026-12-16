import * as THREE from 'three';

export interface IndustrialTextureSet {
  concreteFloor: THREE.CanvasTexture;
  hazardYellow: THREE.CanvasTexture;
  hazardRedWhite: THREE.CanvasTexture;
  woodPallet: THREE.CanvasTexture;
  crateCardboard: THREE.CanvasTexture;
  dockDoor: THREE.CanvasTexture;
}

let cachedTextures: IndustrialTextureSet | null = null;

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildConcreteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 512, 512);

  // Grano sutil determinístico de concreto pulido industrial
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137 + Math.floor(i / 7) * 19) % 512;
    const shade = i % 3 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, 2, 2);
  }

  // Juntas de dilatación de losa industrial
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 509, 509);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  // Sutil brillo de rodadura
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  ctx.strokeRect(5, 5, 502, 502);

  return finalizeTexture(canvas, 14, 14);
}

function buildHazardStripeTexture(
  colorA: string,
  colorB: string,
  repeatX = 4,
  repeatY = 1
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = colorB;
  const stripeW = 32;
  for (let i = -256; i < 512; i += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + stripeW, 0);
    ctx.lineTo(i + stripeW - 256, 256);
    ctx.lineTo(i - 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeTexture(canvas, repeatX, repeatY);
}

function buildWoodPalletTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#92400E';
  ctx.fillRect(0, 0, 256, 256);

  // Tablas paralelas con veta de madera
  for (let row = 0; row < 5; row++) {
    const y = row * 51;
    ctx.fillStyle = row % 2 === 0 ? '#9A4D16' : '#853D0E';
    ctx.fillRect(0, y + 3, 256, 45);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.fillRect(0, y, 256, 3);

    // Vetas sutiles
    ctx.strokeStyle = 'rgba(55, 24, 5, 0.25)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 6; g++) {
      ctx.beginPath();
      ctx.moveTo(0, y + 8 + g * 6);
      ctx.lineTo(256, y + 10 + g * 6);
      ctx.stroke();
    }
  }
  return finalizeTexture(canvas, 1, 1);
}

function buildCrateTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 256, 256);

  // Marco y refuerzo de caja industrial (se tiñe con el color del material)
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);

  // Flejes de sujeción (straps)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillRect(62, 0, 12, 256);
  ctx.fillRect(182, 0, 12, 256);

  // Etiqueta logística blanca con código de barras
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(92, 46, 72, 44);
  ctx.fillStyle = '#0F172A';
  for (let b = 0; b < 14; b++) {
    const bw = b % 3 === 0 ? 3 : 1.5;
    ctx.fillRect(98 + b * 4.2, 54, bw, 22);
  }
  ctx.fillRect(98, 80, 48, 4);

  // Símbolo flechas "Este lado arriba"
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.fillRect(102, 186, 52, 5);
  ctx.beginPath();
  ctx.moveTo(114, 182);
  ctx.lineTo(114, 162);
  ctx.lineTo(106, 162);
  ctx.lineTo(117, 148);
  ctx.lineTo(128, 162);
  ctx.lineTo(120, 162);
  ctx.lineTo(120, 182);
  ctx.fill();

  return finalizeTexture(canvas, 1, 1);
}

function buildDockDoorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, y, 256, 18);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, y + 18, 256, 6);
  }
  // Ventanillas superiores de cortina metálica
  ctx.fillStyle = '#0EA5E9';
  for (let x = 28; x < 230; x += 54) {
    ctx.fillRect(x, 54, 38, 18);
  }
  return finalizeTexture(canvas, 1, 1);
}

export function getIndustrialTextures(): IndustrialTextureSet {
  if (!cachedTextures && typeof document !== 'undefined') {
    cachedTextures = {
      concreteFloor: buildConcreteTexture(),
      hazardYellow: buildHazardStripeTexture('#F59E0B', '#0F172A', 6, 1),
      hazardRedWhite: buildHazardStripeTexture('#DC2626', '#F8FAFC', 3, 3),
      woodPallet: buildWoodPalletTexture(),
      crateCardboard: buildCrateTexture(),
      dockDoor: buildDockDoorTexture(),
    };
  }
  return cachedTextures!;
}
