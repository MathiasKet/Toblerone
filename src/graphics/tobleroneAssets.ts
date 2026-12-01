import { TOBLERONE_FLAVOURS, type TobleroneFlavour } from '../data/flavours';

const ORIGINAL_BOX_PHOTO =
  '/assets/aistudio/Creamy_Toblerone_Milk_Chocolate_Bar___Honey_Almond_Nougat_from_Switzerland__d852a0f5.jpeg';
const ING_CLASSIC_PHOTO =
  '/src/assets/images/toblerone_ing_classic_1795524574657.jpg';
const ING_SPECIALTY_PHOTO =
  '/src/assets/images/toblerone_ing_specialty_1795524574658.jpg';

export interface FlavourTextureSet {
  frontCanvas: HTMLCanvasElement;
  frontBumpCanvas: HTMLCanvasElement;
  nutritionCanvas: HTMLCanvasElement;
  heritageCanvas: HTMLCanvasElement;
  capCanvas: HTMLCanvasElement;
  cardDataUrl: string;
}

export interface TobleroneAssetBundle {
  flavours: FlavourTextureSet[];
  /** 8 photorealistic transparent macro ingredient sprites */
  bitDataUrls: string[];
  /** Shared tactile uncoated paperboard grain bump canvas */
  paperBumpCanvas: HTMLCanvasElement;
  /** Shared textured cocoa + nougat bump canvas for the inner 3D chocolate peaks */
  chocBumpCanvas: HTMLCanvasElement;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Generates realistic subtle uncoated Swiss cardstock paper fiber grain
 * (both as an overlay and as a physical Three.js bump map).
 */
function createPaperGrainCanvas(W: number, H: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const imgData = ctx.createImageData(W, H);
  const d = imgData.data;
  let seed = 190842;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < d.length; i += 4) {
    const v = 122 + Math.floor((rnd() - 0.5) * 28);
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  // Add subtle horizontal carton crease ribs
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < H; y += 6) {
    ctx.fillRect(0, y, W, 1);
  }
  return c;
}

/**
 * Generates realistic cocoa + crushed almond nougat micro-bump texture
 * for the inner 3D Toblerone chocolate peaks.
 */
function createChocolateBumpCanvas(): HTMLCanvasElement {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);

  let seed = 918273;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Fine tempered cocoa-butter satin texture
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 0.8 + rnd() * 2.2;
    const shade = Math.floor(110 + rnd() * 44);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle embedded nougat lumps near base
  for (let i = 0; i < 45; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const rx = 3 + rnd() * 7;
    const ry = 2 + rnd() * 5;
    ctx.fillStyle = 'rgba(225,225,225,0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/**
 * Extracts a single isolated photographic ingredient from a 2x2 white-background studio sheet
 * using border BFS flood-fill so bright interior highlights (like white almond nougat!)
 * stay 100% solid while the exterior studio white backdrop becomes cleanly transparent.
 */
function extractPhotographicIngredient(
  sheet: HTMLImageElement,
  col: 0 | 1,
  row: 0 | 1,
): string {
  const outSize = 320;
  const c = document.createElement('canvas');
  c.width = outSize;
  c.height = outSize;
  const ctx = c.getContext('2d')!;

  const sw = sheet.naturalWidth;
  const sh = sheet.naturalHeight;
  // Inset slightly inside each quadrant (0.025..0.475 / 0.525..0.975) to avoid any grid seam
  const x0 = col === 0 ? sw * 0.025 : sw * 0.525;
  const y0 = row === 0 ? sh * 0.025 : sh * 0.525;
  const cropW = sw * 0.45;
  const cropH = sh * 0.45;

  ctx.drawImage(sheet, x0, y0, cropW, cropH, 0, 0, outSize, outSize);
  const imgData = ctx.getImageData(0, 0, outSize, outSize);
  const data = imgData.data;

  // BFS flood-fill from image edges to detect pure studio white backdrop
  const total = outSize * outSize;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBackdropPixel = (idx: number) => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return luma > 224 && sat < 26;
  };

  const enqueue = (x: number, y: number) => {
    const idx = y * outSize + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isBackdropPixel(idx)) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < outSize; x++) {
    enqueue(x, 0);
    enqueue(x, outSize - 1);
  }
  for (let y = 0; y < outSize; y++) {
    enqueue(0, y);
    enqueue(outSize - 1, y);
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % outSize;
    const cy = (cur - cx) / outSize;
    if (cx > 0) enqueue(cx - 1, cy);
    if (cx < outSize - 1) enqueue(cx + 1, cy);
    if (cy > 0) enqueue(cx, cy - 1);
    if (cy < outSize - 1) enqueue(cx, cy + 1);
  }

  // Apply alpha + soft 2-pixel anti-aliased edge feathering against remaining light fringe
  for (let y = 0; y < outSize; y++) {
    for (let x = 0; x < outSize; x++) {
      const idx = y * outSize + x;
      const p = idx * 4;
      if (isBg[idx]) {
        data[p + 3] = 0;
        continue;
      }
      // Check if adjacent to background for clean soft edge feathering
      let nearBg = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < outSize && ny >= 0 && ny < outSize) {
            if (isBg[ny * outSize + nx]) nearBg++;
          }
        }
      }
      if (nearBg > 0) {
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        if (luma > 205 && sat < 34) {
          const fade = Math.max(0, Math.min(1, (242 - luma) / 38));
          data[p + 3] = Math.round(fade * 255);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}

interface ExtractedOriginalGraphics {
  /** Real photographed classic red/gold/black TOBLERONE wordmark (transparent background) */
  logoCanvas: HTMLCanvasElement;
  /** Real photographed Matterhorn mountain with hidden Bern bear (alpha mask in alpha channel) */
  mountainMaskCanvas: HTMLCanvasElement;
}

/**
 * Extracts the authentic original TOBLERONE wordmark and original Matterhorn-with-hidden-bear
 * directly from the user's real Toblerone photograph so every 3D bar wears the genuine classic packaging.
 */
function extractOriginalBoxGraphics(
  origImg: HTMLImageElement,
): ExtractedOriginalGraphics {
  const sw = origImg.naturalWidth;
  const sh = origImg.naturalHeight;

  // 1. Extract the real classic flared-serif red/gold/black TOBLERONE wordmark
  // Located cleanly in the center of the golden box: x 23.6%..89.5%, y 41.2%..56.5%
  const lx = Math.round(sw * 0.236);
  const ly = Math.round(sh * 0.412);
  const lw = Math.round(sw * 0.659);
  const lh = Math.round(sh * 0.153);

  const logoCanvas = document.createElement('canvas');
  logoCanvas.width = lw * 2;
  logoCanvas.height = lh * 2;
  const lctx = logoCanvas.getContext('2d')!;
  lctx.imageSmoothingEnabled = true;
  lctx.imageSmoothingQuality = 'high';
  lctx.drawImage(origImg, lx, ly, lw, lh, 0, 0, lw * 2, lh * 2);

  const lData = lctx.getImageData(0, 0, logoCanvas.width, logoCanvas.height);
  const ld = lData.data;

  // Sample average yellow carton background near top-left/bottom-right of wordmark crop
  const bgR = 238;
  const bgG = 197;
  const bgB = 64;

  for (let i = 0; i < ld.length; i += 4) {
    const r = ld[i];
    const g = ld[i + 1];
    const b = ld[i + 2];

    // Measure distance from Toblerone yellow carton pixels
    const dr = r - bgR;
    const dg = g - bgG;
    const db = b - bgB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    // Classic yellow background has high R & G, low B, and G close to R*0.82
    const isYellowish = r > 175 && g > 140 && b < 115 && (r - g) < 75;

    if (isYellowish && dist < 52) {
      ld[i + 3] = 0;
    } else if (isYellowish && dist < 86) {
      // Smooth anti-aliased edge along gold/red stroke border
      const t = (dist - 52) / 34;
      ld[i + 3] = Math.round(t * t * 255);
    } else {
      // Boost clarity & crimson richness slightly so it pops crisply on dark & light boxes
      if (r > 130 && g < 85 && b < 85) {
        ld[i] = Math.min(255, Math.round(r * 1.08));
        ld[i + 1] = Math.max(0, Math.round(g * 0.88));
        ld[i + 2] = Math.max(0, Math.round(b * 0.88));
      }
      ld[i + 3] = 255;
    }
  }
  lctx.putImageData(lData, 0, 0);

  // 2. Extract the real photographed Matterhorn mountain + hidden Bern bear silhouette
  // Located on the left end of the box: x 11.4%..28.2%, y 38.6%..62.0%
  const mx = Math.round(sw * 0.114);
  const my = Math.round(sh * 0.386);
  const mw = Math.round(sw * 0.168);
  const mh = Math.round(sh * 0.234);

  const mountainMaskCanvas = document.createElement('canvas');
  mountainMaskCanvas.width = mw * 2;
  mountainMaskCanvas.height = mh * 2;
  const mctx = mountainMaskCanvas.getContext('2d')!;
  mctx.imageSmoothingEnabled = true;
  mctx.imageSmoothingQuality = 'high';
  mctx.drawImage(origImg, mx, my, mw, mh, 0, 0, mw * 2, mh * 2);

  const mData = mctx.getImageData(0, 0, mountainMaskCanvas.width, mountainMaskCanvas.height);
  const md = mData.data;
  const mW = mountainMaskCanvas.width;
  const mH = mountainMaskCanvas.height;

  for (let y = 0; y < mH; y++) {
    for (let x = 0; x < mW; x++) {
      const i = (y * mW + x) * 4;
      const r = md[i];
      const g = md[i + 1];
      const b = md[i + 2];

      // Exclude the small white/black "180 CALORIES" pill on the far bottom-left (x < 34%, y > 52%)
      // and exclude the crimson "T" letter on the far right (r - g > 65)
      const inCalorieBox = x < mW * 0.36 && y > mH * 0.5;
      const isRedLetter = r - g > 62 && r > 120;
      const isWhiteText = r > 180 && g > 170 && b > 140;

      // The mountain illustration is warm golden-brown ochre darker than the bright yellow box
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      // Box yellow has luma ~195-215; mountain ochre has luma ~95-172
      if (inCalorieBox || isRedLetter || isWhiteText || luma > 182) {
        md[i + 3] = 0;
      } else {
        // Convert darkness into crisp ink density alpha (so the hidden Bern bear stays crystal clear!)
        const strength = Math.max(0, Math.min(1, (182 - luma) / 68));
        md[i] = 255;
        md[i + 1] = 255;
        md[i + 2] = 255;
        md[i + 3] = Math.round(Math.pow(strength, 0.85) * 255);
      }
    }
  }
  mctx.putImageData(mData, 0, 0);

  return { logoCanvas, mountainMaskCanvas };
}

/**
 * Draws the tinted real photographed Matterhorn + Hidden Bear onto any canvas.
 */
function drawTintedOriginalMountain(
  ctx: CanvasRenderingContext2D,
  mountainMask: HTMLCanvasElement,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const tmp = document.createElement('canvas');
  tmp.width = mountainMask.width;
  tmp.height = mountainMask.height;
  const tctx = tmp.getContext('2d')!;
  tctx.drawImage(mountainMask, 0, 0);
  tctx.globalCompositeOperation = 'source-in';
  tctx.fillStyle = color;
  tctx.fillRect(0, 0, tmp.width, tmp.height);

  ctx.drawImage(tmp, x, y, w, h);
}

/**
 * Applies authentic uncoated Swiss cardstock paper texture, subtle vertical
 * studio light falloff, and crisp carton fold creases to any face canvas.
 */
function applyRealisticCardstockFinish(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  grain: HTMLCanvasElement,
  isDark: boolean,
) {
  // Paper micro-grain overlay
  ctx.save();
  ctx.globalAlpha = isDark ? 0.14 : 0.1;
  ctx.globalCompositeOperation = 'overlay';
  ctx.drawImage(grain, 0, 0, W, H);
  ctx.restore();

  // Soft studio side-to-side lighting across carton face (mimics physical folded board)
  const sideGrad = ctx.createLinearGradient(0, 0, W, 0);
  sideGrad.addColorStop(0, 'rgba(0,0,0,0.16)');
  sideGrad.addColorStop(0.08, 'rgba(255,255,255,0.10)');
  sideGrad.addColorStop(0.32, 'rgba(255,255,255,0.03)');
  sideGrad.addColorStop(0.86, 'rgba(0,0,0,0.04)');
  sideGrad.addColorStop(1, 'rgba(0,0,0,0.20)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, W, H);

  // Authentic top & bottom carton tuck-flap shadow lines
  const topCrease = ctx.createLinearGradient(0, 0, 0, H * 0.03);
  topCrease.addColorStop(0, 'rgba(0,0,0,0.24)');
  topCrease.addColorStop(0.45, 'rgba(255,255,255,0.08)');
  topCrease.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topCrease;
  ctx.fillRect(0, 0, W, H * 0.03);

  const botCrease = ctx.createLinearGradient(0, H * 0.97, 0, H);
  botCrease.addColorStop(0, 'rgba(0,0,0,0)');
  botCrease.addColorStop(0.55, 'rgba(255,255,255,0.06)');
  botCrease.addColorStop(1, 'rgba(0,0,0,0.26)');
  ctx.fillStyle = botCrease;
  ctx.fillRect(0, H * 0.97, W, H * 0.03);
}

/**
 * Draws the razor-sharp authentic 4-layer embossed Toblerone flared-serif wordmark
 * (cast drop shadow -> black keyline -> metallic Swiss gold bevel -> crimson fill)
 * with zero JPEG chroma-key fringe across every carton colourway.
 */
function drawAuthenticTobleroneWordmark(
  ctx: CanvasRenderingContext2D,
  flavour: TobleroneFlavour,
  cx: number,
  cy: number,
  fontSize: number,
  maxWidth: number,
  bumpCtx?: CanvasRenderingContext2D,
) {
  const letters = 'TOBLERONE'.split('');
  ctx.save();
  ctx.font = `900 ${fontSize}px "Cinzel", Georgia, serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  // Measure individual letter widths so we can space them with classic Toblerone kerning
  const tracking = fontSize * 0.045;
  const widths = letters.map((ch) => ctx.measureText(ch).width);
  const rawTotal =
    widths.reduce((sum, w) => sum + w, 0) + tracking * (letters.length - 1);
  const scaleX = Math.min(1, maxWidth / Math.max(1, rawTotal));

  ctx.translate(cx, cy);
  ctx.scale(scaleX, 1.06);

  const drawLetters = (
    targetCtx: CanvasRenderingContext2D,
    mode: 'fill' | 'stroke',
    dx = 0,
    dy = 0,
  ) => {
    let cursor = -rawTotal / 2;
    letters.forEach((ch, idx) => {
      const lx = cursor + widths[idx] / 2 + dx;
      if (mode === 'stroke') {
        targetCtx.strokeText(ch, lx, dy);
      } else {
        targetCtx.fillText(ch, lx, dy);
      }
      cursor += widths[idx] + tracking;
    });
  };

  // 1. Classic deep offset extruded shadow (matches original printed Toblerone relief)
  ctx.fillStyle = flavour.isDarkBox ? 'rgba(0, 0, 0, 0.85)' : 'rgba(28, 12, 4, 0.78)';
  ctx.lineJoin = 'round';
  ctx.lineWidth = fontSize * 0.095;
  ctx.strokeStyle = flavour.isDarkBox ? '#060403' : '#1D0E06';
  drawLetters(ctx, 'stroke', -fontSize * 0.032, fontSize * 0.042);
  drawLetters(ctx, 'fill', -fontSize * 0.032, fontSize * 0.042);

  // 2. Crisp metallic Swiss gold outer bevel rim
  ctx.lineWidth = fontSize * 0.075;
  ctx.strokeStyle = flavour.logoGold;
  drawLetters(ctx, 'stroke', 0, 0);

  // 3. Hairline dark inner contour for razor-sharp legibility on yellow & white boxes
  ctx.lineWidth = fontSize * 0.022;
  ctx.strokeStyle = '#1E0D07';
  drawLetters(ctx, 'stroke', 0, 0);

  // 4. Signature Toblerone crimson-red rich ink gradient fill
  const redGrad = ctx.createLinearGradient(0, -fontSize * 0.45, 0, fontSize * 0.48);
  redGrad.addColorStop(0, mixHex(flavour.logoRed, '#FF5A52', 0.14));
  redGrad.addColorStop(0.48, flavour.logoRed);
  redGrad.addColorStop(1, mixHex(flavour.logoRed, '#5A080C', 0.28));
  ctx.fillStyle = redGrad;
  drawLetters(ctx, 'fill', 0, 0);

  // 5. Subtle top metallic specular glint inside the embossed letterforms
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#FFF6D8';
  drawLetters(ctx, 'fill', fontSize * 0.008, -fontSize * 0.012);
  ctx.restore();

  ctx.restore();

  // Mirror raised letterforms onto physical Three.js bump map for realistic foil light catch
  if (bumpCtx) {
    bumpCtx.save();
    bumpCtx.font = `900 ${fontSize}px "Cinzel", Georgia, serif`;
    bumpCtx.textBaseline = 'middle';
    bumpCtx.textAlign = 'center';
    bumpCtx.translate(cx, cy);
    bumpCtx.scale(scaleX, 1.06);
    bumpCtx.lineJoin = 'round';
    bumpCtx.lineWidth = fontSize * 0.06;
    bumpCtx.strokeStyle = 'rgba(255,255,255,0.62)';
    bumpCtx.fillStyle = 'rgba(255,255,255,0.85)';
    drawLetters(bumpCtx, 'stroke', 0, 0);
    drawLetters(bumpCtx, 'fill', 0, 0);
    bumpCtx.restore();
  }
}

/**
 * Draws the authentic triangular Toblerone chocolate peak cross-section graphic
 * (with beveled cocoa edges and flavour-accurate honey-almond nougat / inclusions)
 * overlapping the carton front face just like real retail Toblerone cartons.
 */
function drawCartonChocolatePeakGraphic(
  ctx: CanvasRenderingContext2D,
  flavour: TobleroneFlavour,
  cx: number,
  baseY: number,
  triW: number,
  triH: number,
) {
  ctx.save();

  // Soft cast drop shadow onto the paperboard carton beneath the chocolate peak
  ctx.save();
  ctx.shadowColor = 'rgba(18, 10, 4, 0.44)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 9;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - triH);
  ctx.lineTo(cx + triW * 0.5, baseY);
  ctx.lineTo(cx - triW * 0.5, baseY);
  ctx.closePath();
  ctx.fillStyle = flavour.chocColor;
  ctx.fill();
  ctx.restore();

  // Clip inside the triangular chocolate peak silhouette
  ctx.beginPath();
  ctx.moveTo(cx, baseY - triH);
  ctx.lineTo(cx + triW * 0.5, baseY);
  ctx.lineTo(cx - triW * 0.5, baseY);
  ctx.closePath();
  ctx.clip();

  // Base tempered chocolate body shading
  const bodyGrad = ctx.createLinearGradient(cx - triW * 0.5, baseY - triH, cx + triW * 0.5, baseY);
  bodyGrad.addColorStop(0, flavour.chocHighlight);
  bodyGrad.addColorStop(0.5, flavour.chocColor);
  bodyGrad.addColorStop(1, mixHex(flavour.chocColor, '#0A0503', 0.42));
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Left lit facet bevel (gives unmistakable 3D pyramidal chocolate depth)
  ctx.beginPath();
  ctx.moveTo(cx, baseY - triH);
  ctx.lineTo(cx - triW * 0.5, baseY);
  ctx.lineTo(cx - triW * 0.16, baseY);
  ctx.closePath();
  ctx.fillStyle = mixHex(flavour.chocHighlight, '#FFFFFF', flavour.id === 'white-chocolate' ? 0.25 : 0.12);
  ctx.globalAlpha = 0.55;
  ctx.fill();

  // Right shaded facet bevel
  ctx.beginPath();
  ctx.moveTo(cx, baseY - triH);
  ctx.lineTo(cx + triW * 0.5, baseY);
  ctx.lineTo(cx + triW * 0.22, baseY);
  ctx.closePath();
  ctx.fillStyle = '#0D0604';
  ctx.globalAlpha = flavour.id === 'white-chocolate' ? 0.14 : 0.34;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Exposed snapped cross-section base band loaded with honey-almond nougat & variant bits
  const cutY = baseY - triH * 0.32;
  ctx.fillStyle = mixHex(flavour.chocColor, '#000000', 0.18);
  ctx.fillRect(cx - triW * 0.52, cutY, triW * 1.04, triH * 0.36);

  // Deterministic inclusions inside the snapped chocolate base
  let seed = flavour.barcodeSeed * 37 + 1908;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Honey & almond nougat specks
  const nougatCount = flavour.id === 'crunchy-almond' ? 28 : 20;
  for (let i = 0; i < nougatCount; i++) {
    const nx = cx + (rnd() - 0.5) * triW * 0.84;
    const ny = cutY + 6 + rnd() * (triH * 0.27);
    const rw = 4 + rnd() * 9;
    const rh = 3 + rnd() * 6;
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(rnd() * Math.PI);
    ctx.fillStyle =
      flavour.id === 'white-chocolate'
        ? rnd() > 0.45
          ? '#D8AC64'
          : '#FFF8E2'
        : rnd() > 0.35
          ? '#F6E8C8'
          : '#DFB66A';
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Variant-specific chunky inclusions (raisins, candied orange peel, caramelised almonds)
  if (flavour.id === 'fruit-and-nut') {
    for (let i = 0; i < 8; i++) {
      const rx = cx + (rnd() - 0.5) * triW * 0.72;
      const ry = cutY + 8 + rnd() * (triH * 0.24);
      ctx.fillStyle = i % 2 === 0 ? '#4B1536' : '#6A234E';
      ctx.beginPath();
      ctx.ellipse(rx, ry, 7 + rnd() * 5, 5 + rnd() * 3, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (flavour.id === 'orange-twist') {
    for (let i = 0; i < 9; i++) {
      const ox = cx + (rnd() - 0.5) * triW * 0.74;
      const oy = cutY + 8 + rnd() * (triH * 0.24);
      ctx.fillStyle = i % 2 === 0 ? '#F28A1E' : '#FFB84D';
      drawRoundedRect(ctx, ox - 5, oy - 3, 10 + rnd() * 4, 6, 2);
      ctx.fill();
    }
  } else if (flavour.id === 'crunchy-almond') {
    for (let i = 0; i < 9; i++) {
      const ax = cx + (rnd() - 0.5) * triW * 0.76;
      const ay = cutY + 8 + rnd() * (triH * 0.24);
      ctx.fillStyle = i % 2 === 0 ? '#C98A3E' : '#E7B96B';
      ctx.beginPath();
      ctx.ellipse(ax, ay, 8 + rnd() * 4, 4.5 + rnd() * 2, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp specular ridge highlight along the triangle apex edge
  ctx.strokeStyle =
    flavour.id === 'white-chocolate'
      ? 'rgba(255,255,255,0.75)'
      : 'rgba(255, 232, 200, 0.34)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - triH + 2);
  ctx.lineTo(cx - triW * 0.48, baseY - 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * Builds the 100% AUTHENTIC ORIGINAL TOBLERONE 100g FRONT FACE + matching Embossed Bump Map.
 * Uses exact sleek 1656x480 (3.45:1) proportions, full-bleed original Swiss cardstock,
 * photographed Matterhorn-with-hidden-bear, crisp 4-layer embossed red/gold/black TOBLERONE
 * logotype, flavour-specific triangular chocolate peak vignette, and authentic Swiss marks.
 */
function buildOriginalFrontFace(
  flavour: TobleroneFlavour,
  extracted: ExtractedOriginalGraphics | null,
  grain: HTMLCanvasElement,
): { frontCanvas: HTMLCanvasElement; frontBumpCanvas: HTMLCanvasElement } {
  const LW = 1656;
  const LH = 480;
  const horiz = document.createElement('canvas');
  horiz.width = LW;
  horiz.height = LH;
  const ctx = horiz.getContext('2d')!;

  const hBump = document.createElement('canvas');
  hBump.width = LW;
  hBump.height = LH;
  const bctx = hBump.getContext('2d')!;
  bctx.drawImage(grain, 0, 0, LW, LH);

  // Authentic full-bleed Swiss cardstock gradient (zero artificial border rectangle)
  const bg = ctx.createLinearGradient(0, 0, 0, LH);
  bg.addColorStop(0, mixHex(flavour.boxColor, '#FFFFFF', flavour.isDarkBox ? 0.07 : 0.11));
  bg.addColorStop(0.46, flavour.boxColor);
  bg.addColorStop(1, flavour.boxDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, LW, LH);

  // Subtle folded carton shoulder sheen near top & bottom ridge
  const ridgeTop = ctx.createLinearGradient(0, 0, 0, 22);
  ridgeTop.addColorStop(0, 'rgba(255,255,255,0.22)');
  ridgeTop.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = ridgeTop;
  ctx.fillRect(0, 0, LW, 22);

  // 1. REAL PHOTOGRAPHED ORIGINAL MATTERHORN + HIDDEN BERN BEAR (authentic left side)
  if (extracted) {
    drawTintedOriginalMountain(
      ctx,
      extracted.mountainMaskCanvas,
      flavour.mountainColor,
      62,
      46,
      328,
      416,
    );
    bctx.save();
    bctx.globalAlpha = 0.48;
    drawTintedOriginalMountain(
      bctx,
      extracted.mountainMaskCanvas,
      '#FFFFFF',
      62,
      46,
      328,
      416,
    );
    bctx.restore();
  }

  // 2. TOP AUTHENTIC SWISS VARIANT SUBTITLE
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = flavour.boxTextColor;
  ctx.font = '700 26px "Cinzel", Georgia, serif';
  ctx.fillText(flavour.subtitle, LW * 0.605, LH * 0.145);
  ctx.restore();

  // 3. CRISP 4-LAYER EMBOSSED ORIGINAL "TOBLERONE" WORDMARK (zero JPEG halo on any colour)
  drawAuthenticTobleroneWordmark(
    ctx,
    flavour,
    LW * 0.602,
    LH * 0.505,
    176,
    1140,
    bctx,
  );

  // 4. AUTHENTIC TRIANGULAR CHOCOLATE PEAK CROSS-SECTION (like retail Bulletproof/original packs)
  drawCartonChocolatePeakGraphic(
    ctx,
    flavour,
    LW * 0.578,
    LH * 0.77,
    168,
    150,
  );

  // 5. BOTTOM CLASSIC "▲  OF SWITZERLAND  ▲"
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = flavour.boxTextColor;
  ctx.font = '700 24px "Cinzel", Georgia, serif';
  ctx.fillText('▲   OF SWITZERLAND   ▲', LW * 0.602, LH * 0.878);
  ctx.restore();

  // 6. BOTTOM-LEFT AUTHENTIC "180 CALORIES PER 4 PIECES" FRONT BADGE
  ctx.save();
  const calX = 68;
  const calY = LH - 148;
  const calW = 92;
  const calH = 114;
  drawRoundedRect(ctx, calX, calY, calW, calH, 14);
  ctx.fillStyle = flavour.isDarkBox ? 'rgba(248,244,235,0.95)' : 'rgba(255,253,248,0.93)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#1D1815';
  ctx.stroke();

  ctx.fillStyle = '#1D1815';
  ctx.textAlign = 'center';
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(flavour.caloriesPer4, calX + calW / 2, calY + 40);
  ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CALORIES', calX + calW / 2, calY + 66);
  ctx.font = '600 11.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PER 4 PIECES', calX + calW / 2, calY + 88);
  ctx.restore();

  // 7. BOTTOM-RIGHT AUTHENTIC "K-D · e 100g · NET WT 3.52 OZ"
  ctx.save();
  ctx.fillStyle = flavour.boxTextColor;
  ctx.textAlign = 'right';
  ctx.font = '600 21px "DM Mono", monospace';
  ctx.fillText(
    `NET WT 3.52 OZ (${flavour.weight.toLowerCase().replace(' ', '')})`,
    LW - 58,
    LH * 0.88,
  );

  const kdx = LW - 344;
  const kdy = LH * 0.873;
  ctx.beginPath();
  ctx.arc(kdx, kdy, 13, 0, Math.PI * 2);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = flavour.boxTextColor;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('K', kdx, kdy + 1);
  ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('D', kdx + 19, kdy + 3);
  ctx.restore();

  // Rotate horizontal carton -90 deg onto upright (480 x 1656) prism front face
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = LH; // 480
  frontCanvas.height = LW; // 1656
  const fctx = frontCanvas.getContext('2d')!;
  fctx.translate(0, LW);
  fctx.rotate(-Math.PI / 2);
  fctx.drawImage(horiz, 0, 0);
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  applyRealisticCardstockFinish(fctx, LH, LW, grain, flavour.isDarkBox);

  const frontBumpCanvas = document.createElement('canvas');
  frontBumpCanvas.width = LH;
  frontBumpCanvas.height = LW;
  const fbctx = frontBumpCanvas.getContext('2d')!;
  fbctx.translate(0, LW);
  fbctx.rotate(-Math.PI / 2);
  fbctx.drawImage(hBump, 0, 0);

  return { frontCanvas, frontBumpCanvas };
}

/**
 * Helper to scale numeric nutrition values for the authentic per-25g (3 peaks) column.
 */
function scalePer25g(val: string): string {
  const m = val.match(/([\d.]+)\s*(.*)/);
  if (!m) return '—';
  const num = parseFloat(m[1]);
  const unit = m[2].trim();
  if (unit === '%') return val;
  const scaled = num * 0.25;
  const fmt = scaled >= 10 ? Math.round(scaled).toString() : scaled.toFixed(1);
  return `${fmt}${unit ? ` ${unit}` : ''}`;
}

/**
 * Builds the authentic Back Regulatory Nutrition, Allergens & Swiss EAN-13 Barcode face (Face 2).
 */
function buildNutritionFaceCanvas(
  flavour: TobleroneFlavour,
  grain: HTMLCanvasElement,
): HTMLCanvasElement {
  const W = 480;
  const H = 1656;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, flavour.boxColor);
  bg.addColorStop(1, flavour.boxDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const ink = flavour.isDarkBox ? '#F5ECD8' : '#26180C';

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = '900 38px "Cinzel", Georgia, serif';
  ctx.fillText('TOBLERONE', W * 0.5, H * 0.068);

  ctx.font = '500 16px "DM Mono", monospace';
  ctx.fillText(`${flavour.name} · e 100g`, W * 0.5, H * 0.095);

  // Authentic crisp Swiss/EU Dual-Column Nutrition Panel (per 100g | per 25g)
  const px = W * 0.075;
  const py = H * 0.12;
  const pw = W * 0.85;
  const ph = H * 0.345;

  drawRoundedRect(ctx, px, py, pw, ph, 12);
  ctx.fillStyle = 'rgba(253, 250, 244, 0.97)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 20, 12, 0.2)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const cardInk = '#1B1612';
  ctx.fillStyle = cardInk;
  ctx.textAlign = 'left';
  ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NUTRITION INFORMATION', px + 18, py + 40);

  ctx.font = '500 13px "DM Mono", monospace';
  ctx.globalAlpha = 0.72;
  ctx.fillText('Typical values', px + 18, py + 68);
  ctx.textAlign = 'right';
  ctx.fillText('Per 100g', px + pw - 102, py + 68);
  ctx.fillText('Per 25g', px + pw - 18, py + 68);
  ctx.globalAlpha = 1;

  ctx.fillStyle = cardInk;
  ctx.fillRect(px + 18, py + 82, pw - 36, 3);

  flavour.nutrition.forEach((row, idx) => {
    const ry = py + 124 + idx * 56;
    ctx.font = `${row.bold ? 600 : 400} 15.5px "DM Mono", monospace`;
    ctx.fillStyle = cardInk;
    ctx.textAlign = 'left';
    ctx.fillText(row.label, px + 18, ry);
    ctx.textAlign = 'right';
    ctx.fillText(row.value, px + pw - 102, ry);
    ctx.globalAlpha = 0.72;
    ctx.fillText(scalePer25g(row.value), px + pw - 18, ry);
    ctx.globalAlpha = 1;

    if (idx < flavour.nutrition.length - 1) {
      ctx.fillStyle = 'rgba(27, 22, 18, 0.14)';
      ctx.fillRect(px + 18, ry + 18, pw - 36, 1.2);
    }
  });

  // Ingredients & Explicit Allergens Block (EU/Swiss retail style)
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.font = '700 18px "Cinzel", Georgia, serif';
  ctx.fillText('INGREDIENTS & ALLERGENS', W * 0.5, H * 0.512);

  ctx.font = '400 15.5px "DM Mono", monospace';
  const words = flavour.ingredients.split(' ');
  const maxWidth = W * 0.82;
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  lines.slice(0, 6).forEach((line, idx) => {
    ctx.fillText(line, W * 0.5, H * 0.542 + idx * 25);
  });

  // Bold Allergen Warning Strip (authentic retail carton callout)
  const algY = H * 0.662;
  drawRoundedRect(ctx, W * 0.08, algY - 22, W * 0.84, 54, 8);
  ctx.fillStyle = flavour.isDarkBox
    ? 'rgba(255, 250, 240, 0.12)'
    : 'rgba(28, 20, 12, 0.08)';
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`CONTAINS: ${flavour.allergens.join(' · ').toUpperCase()}`, W * 0.5, algY + 2);
  ctx.font = '400 12px "DM Mono", monospace';
  ctx.globalAlpha = 0.82;
  ctx.fillText('STORE IN A COOL, DRY PLACE · PROTECT FROM HEAT', W * 0.5, algY + 21);
  ctx.globalAlpha = 1;

  // Authentic Swiss Cocoa Life Sustainability & Origin Stamp
  ctx.font = '700 14.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('COCOA LIFE · 100% SUSTAINABLY SOURCED COCOA', W * 0.5, H * 0.728);

  // Swiss EAN-13 Retail Barcode Card
  const bx = W * 0.16;
  const by = H * 0.758;
  const bw = W * 0.68;
  const bh = H * 0.105;
  drawRoundedRect(ctx, bx, by, bw, bh, 10);
  ctx.fillStyle = 'rgba(255, 254, 250, 0.97)';
  ctx.fill();

  let seed = flavour.barcodeSeed;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  let curX = bx + 24;
  const endX = bx + bw - 24;
  ctx.fillStyle = '#151210';
  while (curX < endX - 5) {
    const barW = rand() > 0.65 ? 4.5 : rand() > 0.35 ? 2.8 : 1.8;
    const gap = rand() > 0.55 ? 3.5 : 2.2;
    ctx.fillRect(curX, by + 16, barW, bh - 52);
    curX += barW + gap;
  }

  ctx.font = '500 16px "DM Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#151210';
  ctx.fillText(flavour.barcodeNumber, W * 0.5, by + bh - 12);

  // Authentic Bern Manufacturer Address Footer
  ctx.fillStyle = ink;
  ctx.font = '700 15px "Cinzel", Georgia, serif';
  ctx.fillText('MONDELĒZ SCHWEIZ PRODUCTION GMBH', W * 0.5, H * 0.905);
  ctx.font = '400 13px "DM Mono", monospace';
  ctx.globalAlpha = 0.8;
  ctx.fillText('RIEDBACHSTRASSE 150-151 · 3027 BERN · SWITZERLAND', W * 0.5, H * 0.928);
  ctx.globalAlpha = 1;

  applyRealisticCardstockFinish(ctx, W, H, grain, flavour.isDarkBox);
  return canvas;
}

/**
 * Builds the 3rd triangular prism face — Authentic Secondary Branded Side Panel
 * with real longitudinal perforated unzip tear-strip along the edge (just like real 100g cartons!).
 */
function buildHeritageFaceCanvas(
  flavour: TobleroneFlavour,
  extracted: ExtractedOriginalGraphics | null,
  grain: HTMLCanvasElement,
): HTMLCanvasElement {
  const LW = 1656;
  const LH = 480;
  const horiz = document.createElement('canvas');
  horiz.width = LW;
  horiz.height = LH;
  const ctx = horiz.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, LH);
  bg.addColorStop(0, mixHex(flavour.boxColor, '#FFFFFF', flavour.isDarkBox ? 0.05 : 0.08));
  bg.addColorStop(0.5, flavour.boxColor);
  bg.addColorStop(1, flavour.boxDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, LW, LH);

  const ink = flavour.isDarkBox ? '#F5ECD8' : '#26180C';

  // 1. Authentic Longitudinal Perforated Unzip Tear-Strip along top edge of side panel
  ctx.save();
  const tearY1 = 56;
  const tearY2 = 96;
  ctx.fillStyle = flavour.isDarkBox
    ? 'rgba(255, 245, 220, 0.06)'
    : 'rgba(28, 18, 8, 0.055)';
  ctx.fillRect(0, tearY1, LW, tearY2 - tearY1);

  ctx.strokeStyle = flavour.isDarkBox
    ? 'rgba(244, 213, 109, 0.52)'
    : 'rgba(56, 34, 10, 0.42)';
  ctx.setLineDash([12, 8]);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(40, tearY1);
  ctx.lineTo(LW - 40, tearY1);
  ctx.moveTo(40, tearY2);
  ctx.lineTo(LW - 40, tearY2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Thumb-press pull-tab arrow at left end of tear-strip
  ctx.fillStyle = flavour.logoRed;
  ctx.beginPath();
  ctx.moveTo(74, (tearY1 + tearY2) / 2);
  ctx.lineTo(106, tearY1 + 7);
  ctx.lineTo(106, tearY2 - 7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.font = '500 17px "DM Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'PULL TEAR STRIP TO OPEN   ·   PUSH PEAK INWARD TO SNAP   ·   EST. 1908 BERN',
    126,
    (tearY1 + tearY2) / 2,
  );
  ctx.restore();

  // 2. Authentic Secondary Branded Side Layout (Matterhorn + longitudinal TOBLERONE)
  if (extracted) {
    drawTintedOriginalMountain(
      ctx,
      extracted.mountainMaskCanvas,
      flavour.mountainColor,
      78,
      118,
      268,
      332,
    );
  }

  drawAuthenticTobleroneWordmark(
    ctx,
    flavour,
    LW * 0.59,
    LH * 0.56,
    144,
    1020,
  );

  // Authentic Multi-Language Swiss Heritage Tagline below secondary logo
  ctx.save();
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 20px "Cinzel", Georgia, serif';
  ctx.fillText(
    'CHOCOLAT SUISSE  ·  SCHWEIZER SCHOKOLADE  ·  SWISS CHOCOLATE',
    LW * 0.59,
    LH * 0.875,
  );
  ctx.restore();

  // Rotate -90 deg onto upright (480 x 1656) prism side face
  const canvas = document.createElement('canvas');
  canvas.width = LH; // 480
  canvas.height = LW; // 1656
  const out = canvas.getContext('2d')!;
  out.translate(0, LW);
  out.rotate(-Math.PI / 2);
  out.drawImage(horiz, 0, 0);
  out.setTransform(1, 0, 0, 1, 0, 0);
  applyRealisticCardstockFinish(out, LH, LW, grain, flavour.isDarkBox);
  return canvas;
}

/**
 * Builds the triangular end-cap texture (authentic mini Matterhorn + TOBLERONE crest
 * + folded cardboard tuck-flap die-cut seams).
 */
function buildEndCapCanvas(
  flavour: TobleroneFlavour,
  extracted: ExtractedOriginalGraphics | null,
  grain: HTMLCanvasElement,
): HTMLCanvasElement {
  const S = 320;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = flavour.boxColor;
  ctx.fillRect(0, 0, S, S);

  if (extracted) {
    drawTintedOriginalMountain(
      ctx,
      extracted.mountainMaskCanvas,
      flavour.mountainColor,
      S * 0.25,
      S * 0.24,
      S * 0.5,
      S * 0.52,
    );
  }

  // Crisp mini embossed TOBLERONE wordmark across triangle base
  drawAuthenticTobleroneWordmark(ctx, flavour, S * 0.5, S * 0.82, 28, S * 0.72);

  // Folded cardboard tuck-seam line
  ctx.strokeStyle = flavour.isDarkBox ? 'rgba(255,255,255,0.18)' : 'rgba(30,18,6,0.24)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(S * 0.14, S * 0.7);
  ctx.lineTo(S * 0.86, S * 0.7);
  ctx.stroke();

  applyRealisticCardstockFinish(ctx, S, S, grain, flavour.isDarkBox);
  return canvas;
}

/**
 * Generates a photorealistic 3D-perspective upright Toblerone 100g triangular carton render
 * matching the sleek 3.45:1 equilateral prism geometry for Shop Cards, Builder slots, and thumbnails.
 */
function buildPhotorealisticCardPreview(
  frontCanvas: HTMLCanvasElement,
  flavour: TobleroneFlavour,
): string {
  const W = 320;
  const H = 840;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const mainW = 204;
  const mainH = Math.round(mainW * 3.45); // 704px — exact match to 3D prism aspect!
  const padX = Math.round((W - mainW - 26) / 2);
  const padY = Math.round((H - mainH) / 2);

  // Soft realistic cast floor shadow beneath standing prism
  const sh = ctx.createRadialGradient(
    W * 0.51,
    H - 36,
    8,
    W * 0.51,
    H - 36,
    W * 0.36,
  );
  sh.addColorStop(0, 'rgba(14, 8, 4, 0.44)');
  sh.addColorStop(1, 'rgba(14, 8, 4, 0)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, H - 64, W, 64);

  // Shaded right beveled face of the equilateral triangular prism
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(padX + mainW, padY + 6);
  ctx.lineTo(padX + mainW + 28, padY + 26);
  ctx.lineTo(padX + mainW + 28, padY + mainH - 14);
  ctx.lineTo(padX + mainW, padY + mainH);
  ctx.closePath();
  const sideG = ctx.createLinearGradient(padX + mainW, 0, padX + mainW + 28, 0);
  sideG.addColorStop(0, mixHex(flavour.boxDeep, '#080503', 0.24));
  sideG.addColorStop(1, mixHex(flavour.boxDeep, '#050302', 0.52));
  ctx.fillStyle = sideG;
  ctx.fill();
  ctx.restore();

  // Top triangular prism folded end cap
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(padX, padY);
  ctx.lineTo(padX + mainW, padY + 6);
  ctx.lineTo(padX + mainW + 28, padY + 26);
  ctx.lineTo(padX + 26, padY + 14);
  ctx.closePath();
  ctx.fillStyle = mixHex(flavour.boxColor, '#FFFFFF', flavour.isDarkBox ? 0.1 : 0.16);
  ctx.fill();
  ctx.restore();

  // Main front face with authentic full-bleed original packaging
  ctx.save();
  drawRoundedRect(ctx, padX, padY, mainW, mainH, 3);
  ctx.clip();
  ctx.drawImage(frontCanvas, padX, padY, mainW, mainH);

  // Crisp studio highlight along the left folded carton corner edge
  const hl = ctx.createLinearGradient(padX, 0, padX + 14, 0);
  hl.addColorStop(0, 'rgba(255,255,255,0.34)');
  hl.addColorStop(0.4, 'rgba(255,255,255,0.08)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl;
  ctx.fillRect(padX, padY, 14, mainH);

  // Subtle right corner crease shadow
  const rs = ctx.createLinearGradient(padX + mainW - 9, 0, padX + mainW, 0);
  rs.addColorStop(0, 'rgba(0,0,0,0)');
  rs.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = rs;
  ctx.fillRect(padX + mainW - 9, padY, 9, mainH);
  ctx.restore();

  return canvas.toDataURL('image/png');
}

export async function createTobleroneAssets(): Promise<TobleroneAssetBundle> {
  if (document.fonts && document.fonts.load) {
    try {
      await Promise.all([
        document.fonts.load('400 64px "Archivo Black"'),
        document.fonts.load('700 44px "Cinzel"'),
        document.fonts.load('900 48px "Cinzel"'),
        document.fonts.load('500 20px "DM Mono"'),
        document.fonts.load('700 22px "Plus Jakarta Sans"'),
      ]);
    } catch {
      // Fallback safely
    }
  }

  const [origBoxImg, classicIngImg, specialtyIngImg] = await Promise.all([
    loadImage(ORIGINAL_BOX_PHOTO),
    loadImage(ING_CLASSIC_PHOTO),
    loadImage(ING_SPECIALTY_PHOTO),
  ]);

  const extracted = origBoxImg ? extractOriginalBoxGraphics(origBoxImg) : null;
  const paperBumpCanvas = createPaperGrainCanvas(512, 1024);
  const chocBumpCanvas = createChocolateBumpCanvas();

  const flavours: FlavourTextureSet[] = TOBLERONE_FLAVOURS.map((flavour) => {
    const { frontCanvas, frontBumpCanvas } = buildOriginalFrontFace(
      flavour,
      extracted,
      paperBumpCanvas,
    );
    const nutritionCanvas = buildNutritionFaceCanvas(flavour, paperBumpCanvas);
    const heritageCanvas = buildHeritageFaceCanvas(flavour, extracted, paperBumpCanvas);
    const capCanvas = buildEndCapCanvas(flavour, extracted, paperBumpCanvas);
    const cardDataUrl = buildPhotorealisticCardPreview(frontCanvas, flavour);

    return {
      frontCanvas,
      frontBumpCanvas,
      nutritionCanvas,
      heritageCanvas,
      capCanvas,
      cardDataUrl,
    };
  });

  // Extract all 8 real macro photographic ingredients with clean alpha transparency!
  // 0: Golden honey splash, 1: Roasted almonds, 2: White honey-almond nougat, 3: Milk chocolate peak
  // 4: Salted caramelised almonds, 5: Candied orange peel & ginger, 6: Plump raisins, 7: Cocoa beans & dark peak
  const bitDataUrls: string[] = [];
  if (classicIngImg) {
    bitDataUrls.push(
      extractPhotographicIngredient(classicIngImg, 0, 0),
      extractPhotographicIngredient(classicIngImg, 1, 0),
      extractPhotographicIngredient(classicIngImg, 0, 1),
      extractPhotographicIngredient(classicIngImg, 1, 1),
    );
  }
  if (specialtyIngImg) {
    bitDataUrls.push(
      extractPhotographicIngredient(specialtyIngImg, 0, 0),
      extractPhotographicIngredient(specialtyIngImg, 1, 0),
      extractPhotographicIngredient(specialtyIngImg, 0, 1),
      extractPhotographicIngredient(specialtyIngImg, 1, 1),
    );
  }

  // Fallback safeguard if any sheet fails to load
  while (bitDataUrls.length < 8) {
    bitDataUrls.push(flavours[0].cardDataUrl);
  }

  return {
    flavours,
    bitDataUrls,
    paperBumpCanvas,
    chocBumpCanvas,
  };
}
