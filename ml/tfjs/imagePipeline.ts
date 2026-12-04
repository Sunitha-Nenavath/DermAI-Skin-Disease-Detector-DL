import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';

export interface DecodedImage {
  width: number;
  height: number;
  data: Uint8Array; // RGBA interleaved (width * height * 4)
}

export const HAM10000_CLASSES = ['mel', 'nv', 'bcc', 'akiec', 'bkl', 'df', 'vasc'] as const;
export type HamClassCode = (typeof HAM10000_CLASSES)[number];

export const HAM10000_NAMES: Record<HamClassCode, string> = {
  mel: 'Melanoma',
  nv: 'Melanocytic Nevi',
  bcc: 'Basal Cell Carcinoma',
  akiec: 'Actinic Keratoses',
  bkl: 'Benign Keratosis',
  df: 'Dermatofibroma',
  vasc: 'Vascular Lesions',
};

export const HAM10000_RISK: Record<HamClassCode, 'Low' | 'Moderate' | 'High'> = {
  mel: 'High',
  bcc: 'Moderate',
  akiec: 'Moderate',
  nv: 'Low',
  bkl: 'Low',
  df: 'Low',
  vasc: 'Low',
};

export const PATCH_GRID = 8; // 8x8 = 64 spatial lesion patches
export const NUM_PATCHES = PATCH_GRID * PATCH_GRID; // 64
export const PATCH_CHANNELS = 16; // 16 clinically grounded dermoscopic channels per spatial patch

/**
 * Decodes JPEG or PNG image buffer into raw RGBA pixel array.
 */
export function decodeImageBuffer(buffer: Buffer): DecodedImage {
  if (buffer.length < 8) {
    throw new Error('Image buffer too small to decode.');
  }

  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;

  if (isPng) {
    const parsed = PNG.sync.read(buffer);
    return {
      width: parsed.width,
      height: parsed.height,
      data: new Uint8Array(parsed.data.buffer, parsed.data.byteOffset, parsed.data.byteLength),
    };
  }

  const decoded = jpeg.decode(buffer, { useTArray: true, formatAsRGBA: true });
  return {
    width: decoded.width,
    height: decoded.height,
    data: new Uint8Array(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength),
  };
}

/**
 * Bilinear resize of RGBA image to target dimensions.
 */
export function resizeRGBA(src: DecodedImage, dstW: number, dstH: number): DecodedImage {
  const out = new Uint8Array(dstW * dstH * 4);
  const scaleX = src.width / dstW;
  const scaleY = src.height / dstH;

  for (let y = 0; y < dstH; y++) {
    const fy = (y + 0.5) * scaleY - 0.5;
    const y0 = Math.max(0, Math.min(src.height - 1, Math.floor(fy)));
    const y1 = Math.max(0, Math.min(src.height - 1, y0 + 1));
    const dy = Math.max(0, fy - y0);

    for (let x = 0; x < dstW; x++) {
      const fx = (x + 0.5) * scaleX - 0.5;
      const x0 = Math.max(0, Math.min(src.width - 1, Math.floor(fx)));
      const x1 = Math.max(0, Math.min(src.width - 1, x0 + 1));
      const dx = Math.max(0, fx - x0);

      const i00 = (y0 * src.width + x0) * 4;
      const i10 = (y0 * src.width + x1) * 4;
      const i01 = (y1 * src.width + x0) * 4;
      const i11 = (y1 * src.width + x1) * 4;
      const dstIdx = (y * dstW + x) * 4;

      for (let c = 0; c < 3; c++) {
        const top = src.data[i00 + c] * (1 - dx) + src.data[i10 + c] * dx;
        const bot = src.data[i01 + c] * (1 - dx) + src.data[i11 + c] * dx;
        out[dstIdx + c] = Math.round(top * (1 - dy) + bot * dy);
      }
      out[dstIdx + 3] = 255;
    }
  }

  return { width: dstW, height: dstH, data: out };
}

/**
 * Center-crop square region and resize to (size x size).
 */
export function cropAndResizeRGBA(
  src: DecodedImage,
  size: number,
  zoomFraction = 1.0,
  offsetX = 0,
  offsetY = 0
): DecodedImage {
  const minDim = Math.min(src.width, src.height);
  const cropSide = Math.max(16, Math.round(minDim * Math.min(1, Math.max(0.5, zoomFraction))));
  const maxShiftX = Math.max(0, Math.floor((src.width - cropSide) / 2));
  const maxShiftY = Math.max(0, Math.floor((src.height - cropSide) / 2));

  const sx = Math.max(
    0,
    Math.min(src.width - cropSide, Math.floor((src.width - cropSide) / 2 + offsetX * maxShiftX))
  );
  const sy = Math.max(
    0,
    Math.min(src.height - cropSide, Math.floor((src.height - cropSide) / 2 + offsetY * maxShiftY))
  );

  const cropped = new Uint8Array(cropSide * cropSide * 4);
  for (let y = 0; y < cropSide; y++) {
    const srcRowStart = ((sy + y) * src.width + sx) * 4;
    const dstRowStart = y * cropSide * 4;
    cropped.set(src.data.subarray(srcRowStart, srcRowStart + cropSide * 4), dstRowStart);
  }

  return resizeRGBA({ width: cropSide, height: cropSide, data: cropped }, size, size);
}

/**
 * Extracts a spatially aligned [64 x 16] dermoscopic patch-token matrix (representing an 8x8 grid)
 * directly from a 64x64 lesion photograph.
 *
 * Each patch token encodes 16 ABCD-aligned visual features:
 *  0-2:  Mean R, G, B (pigmentation tone)
 *  3-5:  StdDev R, G, B (local color variegation)
 *  6-8:  Mean Hue, Saturation, Luminance (erythema / melanin / vascular cues)
 *  9:    Edge gradient energy (border sharpness & irregularity)
 *  10:   Relative luminance drop vs surrounding skin border (lesion depth/prominence)
 *  11:   Vascular Red-Green index (R - G)
 *  12:   Melanin Warmth Blue-Yellow index (R - B)
 *  13:   Radial proximity to lesion center (spatial positional encoding)
 *  14:   Left-right mirror asymmetry delta (A-criterion)
 *  15:   High-frequency Laplacian micro-texture (keratotic / scaly surface energy)
 */
export function extractSpatialPatchTokens(
  img64: DecodedImage,
  opts?: {
    flipH?: boolean;
    flipV?: boolean;
    rotate90?: 0 | 1 | 2 | 3;
    brightness?: number;
    contrast?: number;
  }
): Float32Array {
  const size = 64;
  const src = img64.width === size && img64.height === size ? img64 : resizeRGBA(img64, size, size);
  const flipH = opts?.flipH ?? false;
  const flipV = opts?.flipV ?? false;
  const rot = opts?.rotate90 ?? 0;
  const brightness = opts?.brightness ?? 0;
  const contrast = opts?.contrast ?? 1;

  const rgb = new Float32Array(size * size * 3);
  const lum = new Float32Array(size * size);

  let borderLumSum = 0;
  let borderR = 0;
  let borderG = 0;
  let borderB = 0;
  let borderCount = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sx = flipH ? size - 1 - x : x;
      let sy = flipV ? size - 1 - y : y;
      if (rot === 1) {
        const t = sx;
        sx = sy;
        sy = size - 1 - t;
      } else if (rot === 2) {
        sx = size - 1 - sx;
        sy = size - 1 - sy;
      } else if (rot === 3) {
        const t = sx;
        sx = size - 1 - sy;
        sy = t;
      }

      const sIdx = (sy * size + sx) * 4;
      const dIdx = (y * size + x) * 3;
      const r = Math.max(0, Math.min(1, (src.data[sIdx] / 255 - 0.5) * contrast + 0.5 + brightness));
      const g = Math.max(0, Math.min(1, (src.data[sIdx + 1] / 255 - 0.5) * contrast + 0.5 + brightness));
      const b = Math.max(0, Math.min(1, (src.data[sIdx + 2] / 255 - 0.5) * contrast + 0.5 + brightness));

      rgb[dIdx] = r;
      rgb[dIdx + 1] = g;
      rgb[dIdx + 2] = b;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      lum[y * size + x] = l;

      if (x < 6 || x >= size - 6 || y < 6 || y >= size - 6) {
        borderLumSum += l;
        borderR += r;
        borderG += g;
        borderB += b;
        borderCount++;
      }
    }
  }

  const bLum = borderCount > 0 ? borderLumSum / borderCount : 0.7;
  const bR = borderCount > 0 ? borderR / borderCount : 0.8;
  const bG = borderCount > 0 ? borderG / borderCount : 0.7;
  const bB = borderCount > 0 ? borderB / borderCount : 0.6;

  const patchSize = size / PATCH_GRID; // 8
  const tokens = new Float32Array(NUM_PATCHES * PATCH_CHANNELS);
  const patchLums = new Float32Array(NUM_PATCHES);

  for (let gy = 0; gy < PATCH_GRID; gy++) {
    for (let gx = 0; gx < PATCH_GRID; gx++) {
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumH = 0;
      let sumS = 0;
      let sumL = 0;
      let sumEdge = 0;
      let sumLap = 0;
      const count = patchSize * patchSize;

      const yStart = gy * patchSize;
      const xStart = gx * patchSize;

      for (let py = yStart; py < yStart + patchSize; py++) {
        for (let px = xStart; px < xStart + patchSize; px++) {
          const pIdx = (py * size + px) * 3;
          const r = rgb[pIdx];
          const g = rgb[pIdx + 1];
          const b = rgb[pIdx + 2];
          const cLum = lum[py * size + px];

          sumR += r;
          sumG += g;
          sumB += b;
          sumL += cLum;

          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const delta = maxC - minC;
          const sat = maxC > 1e-5 ? delta / maxC : 0;
          let hue = 0;
          if (delta > 1e-5) {
            if (maxC === r) hue = (((g - b) / delta) % 6) / 6;
            else if (maxC === g) hue = ((b - r) / delta + 2) / 6;
            else hue = ((r - g) / delta + 4) / 6;
            if (hue < 0) hue += 1;
          }
          sumH += hue;
          sumS += sat;

          const lL = lum[py * size + Math.max(0, px - 1)];
          const lR = lum[py * size + Math.min(size - 1, px + 1)];
          const lU = lum[Math.max(0, py - 1) * size + px];
          const lD = lum[Math.min(size - 1, py + 1) * size + px];
          sumEdge += Math.hypot(lR - lL, lD - lU);
          sumLap += Math.abs(4 * cLum - lL - lR - lU - lD);
        }
      }

      const meanR = sumR / count;
      const meanG = sumG / count;
      const meanB = sumB / count;
      const meanL = sumL / count;
      patchLums[gy * PATCH_GRID + gx] = meanL;

      let varR = 0;
      let varG = 0;
      let varB = 0;
      for (let py = yStart; py < yStart + patchSize; py++) {
        for (let px = xStart; px < xStart + patchSize; px++) {
          const pIdx = (py * size + px) * 3;
          varR += (rgb[pIdx] - meanR) ** 2;
          varG += (rgb[pIdx + 1] - meanG) ** 2;
          varB += (rgb[pIdx + 2] - meanB) ** 2;
        }
      }

      const distNorm = Math.hypot((gx + 0.5) / PATCH_GRID - 0.5, (gy + 0.5) / PATCH_GRID - 0.5) * 1.414;
      const outIdx = (gy * PATCH_GRID + gx) * PATCH_CHANNELS;
      tokens[outIdx] = meanR - bR * 0.5;
      tokens[outIdx + 1] = meanG - bG * 0.5;
      tokens[outIdx + 2] = meanB - bB * 0.5;
      tokens[outIdx + 3] = Math.min(1, Math.sqrt(varR / count) * 5);
      tokens[outIdx + 4] = Math.min(1, Math.sqrt(varG / count) * 5);
      tokens[outIdx + 5] = Math.min(1, Math.sqrt(varB / count) * 5);
      tokens[outIdx + 6] = sumH / count;
      tokens[outIdx + 7] = sumS / count;
      tokens[outIdx + 8] = meanL;
      tokens[outIdx + 9] = Math.min(1, (sumEdge / count) * 4);
      tokens[outIdx + 10] = Math.max(-1, Math.min(1, (bLum - meanL) * 3.0));
      tokens[outIdx + 11] = Math.max(-1, Math.min(1, (meanR - meanG) * 3.0));
      tokens[outIdx + 12] = Math.max(-1, Math.min(1, (meanR - meanB) * 2.5));
      tokens[outIdx + 13] = Math.max(0, 1 - distNorm);
      tokens[outIdx + 14] = 0; // Filled below with mirror asymmetry
      tokens[outIdx + 15] = Math.min(1, (sumLap / count) * 6);
    }
  }

  // Channel 14: Horizontal mirror asymmetry across vertical midline
  for (let gy = 0; gy < PATCH_GRID; gy++) {
    for (let gx = 0; gx < PATCH_GRID; gx++) {
      const mirrorX = PATCH_GRID - 1 - gx;
      const asym = Math.abs(patchLums[gy * PATCH_GRID + gx] - patchLums[gy * PATCH_GRID + mirrorX]);
      tokens[(gy * PATCH_GRID + gx) * PATCH_CHANNELS + 14] = Math.min(1, asym * 4);
    }
  }

  return tokens;
}

/**
 * Generates an Otsu-thresholded lesion segmentation mask PNG (base64 data URI).
 */
export function generateLesionMaskPngBase64(src: DecodedImage, outSize = 224): string {
  const resized = resizeRGBA(src, outSize, outSize);
  const n = outSize * outSize;
  const gray = new Uint8Array(n);
  const hist = new Uint32Array(256);

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const lum = Math.round(
      0.299 * resized.data[p] + 0.587 * resized.data[p + 1] + 0.114 * resized.data[p + 2]
    );
    gray[i] = lum;
    hist[lum]++;
  }

  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = n - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar) {
      maxVar = between;
      threshold = t;
    }
  }

  const binary = new Uint8Array(n);
  const cx = outSize / 2;
  const cy = outSize / 2;
  const maxR = outSize * 0.46;

  for (let y = 0; y < outSize; y++) {
    for (let x = 0; x < outSize; x++) {
      const idx = y * outSize + x;
      const dist = Math.hypot(x - cx, y - cy);
      if (gray[idx] <= threshold && dist < maxR) {
        binary[idx] = 1;
      }
    }
  }

  const png = new PNG({ width: outSize, height: outSize });
  for (let y = 0; y < outSize; y++) {
    for (let x = 0; x < outSize; x++) {
      const idx = y * outSize + x;
      const p = idx * 4;
      const isFg = binary[idx] === 1;
      let isEdge = false;
      if (isFg && x > 0 && x < outSize - 1 && y > 0 && y < outSize - 1) {
        if (
          binary[idx - 1] === 0 ||
          binary[idx + 1] === 0 ||
          binary[idx - outSize] === 0 ||
          binary[idx + outSize] === 0
        ) {
          isEdge = true;
        }
      }

      if (isEdge) {
        png.data[p] = 0;
        png.data[p + 1] = 240;
        png.data[p + 2] = 255;
        png.data[p + 3] = 255;
      } else if (isFg) {
        png.data[p] = Math.round(resized.data[p] * 0.55 + 14 * 0.45);
        png.data[p + 1] = Math.round(resized.data[p + 1] * 0.55 + 159 * 0.45);
        png.data[p + 2] = Math.round(resized.data[p + 2] * 0.55 + 142 * 0.45);
        png.data[p + 3] = 255;
      } else {
        png.data[p] = Math.round(resized.data[p] * 0.45);
        png.data[p + 1] = Math.round(resized.data[p + 1] * 0.45);
        png.data[p + 2] = Math.round(resized.data[p + 2] * 0.45);
        png.data[p + 3] = 255;
      }
    }
  }

  const outBuf = PNG.sync.write(png);
  return `data:image/png;base64,${outBuf.toString('base64')}`;
}

/**
 * Upsamples a real Grad-CAM spatial activation grid [camH x camW] to [outSize x outSize]
 * and renders a smooth Jet colormap PNG data URI.
 */
export function renderGradCamPngBase64(
  camGrid: Float32Array,
  camH: number,
  camW: number,
  outSize = 224
): string {
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (let i = 0; i < camGrid.length; i++) {
    if (camGrid[i] < minVal) minVal = camGrid[i];
    if (camGrid[i] > maxVal) maxVal = camGrid[i];
  }
  const range = maxVal - minVal > 1e-8 ? maxVal - minVal : 1;

  const norm = new Float32Array(camGrid.length);
  for (let i = 0; i < camGrid.length; i++) {
    norm[i] = Math.max(0, Math.min(1, (camGrid[i] - minVal) / range));
  }

  const png = new PNG({ width: outSize, height: outSize });
  const scaleX = (camW - 1) / Math.max(1, outSize - 1);
  const scaleY = (camH - 1) / Math.max(1, outSize - 1);

  for (let y = 0; y < outSize; y++) {
    const fy = y * scaleY;
    const y0 = Math.floor(fy);
    const y1 = Math.min(camH - 1, y0 + 1);
    const dy = fy - y0;

    for (let x = 0; x < outSize; x++) {
      const fx = x * scaleX;
      const x0 = Math.floor(fx);
      const x1 = Math.min(camW - 1, x0 + 1);
      const dx = fx - x0;

      const v00 = norm[y0 * camW + x0];
      const v10 = norm[y0 * camW + x1];
      const v01 = norm[y1 * camW + x0];
      const v11 = norm[y1 * camW + x1];

      const top = v00 * (1 - dx) + v10 * dx;
      const bot = v01 * (1 - dx) + v11 * dx;
      const val = Math.max(0, Math.min(1, top * (1 - dy) + bot * dy));

      let r = 0;
      let g = 0;
      let b = 0;
      if (val < 0.25) {
        r = 0;
        g = Math.round(255 * (val / 0.25));
        b = 255;
      } else if (val < 0.5) {
        r = 0;
        g = 255;
        b = Math.round(255 * (1 - (val - 0.25) / 0.25));
      } else if (val < 0.75) {
        r = Math.round(255 * ((val - 0.5) / 0.25));
        g = 255;
        b = 0;
      } else {
        r = 255;
        g = Math.round(255 * (1 - (val - 0.75) / 0.25));
        b = 0;
      }

      const p = (y * outSize + x) * 4;
      png.data[p] = r;
      png.data[p + 1] = g;
      png.data[p + 2] = b;
      png.data[p + 3] = Math.round(55 + val * 195);
    }
  }

  const outBuf = PNG.sync.write(png);
  return `data:image/png;base64,${outBuf.toString('base64')}`;
}
