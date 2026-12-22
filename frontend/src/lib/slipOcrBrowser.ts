import { extractSlip, type SlipExtraction } from '@/lib/paymentSlipOcr';

const READ_TIMEOUT_MS = 45_000;

async function loadDrawableImage(
  source: File | string
): Promise<{ drawable: CanvasImageSource; width: number; height: number } | null> {
  if (typeof document === 'undefined') return null;

  if (typeof source !== 'string' && typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(source);
      return { drawable: bitmap, width: bitmap.width, height: bitmap.height };
    } catch {
      // Fall through to HTMLImageElement loader
    }
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      let objectUrl: string | null = null;
      const cleanup = () => {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      };
      img.onload = () => {
        cleanup();
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          resolve({ drawable: img, width: img.naturalWidth, height: img.naturalHeight });
        } else {
          resolve(null);
        }
      };
      img.onerror = () => {
        cleanup();
        resolve(null);
      };
      if (typeof source === 'string') {
        img.src = source;
      } else {
        objectUrl = URL.createObjectURL(source);
        img.src = objectUrl;
      }
    } catch {
      resolve(null);
    }
  });
}

/**
 * Generates high-signal canvas variants so dark-theme wallet screenshots
 * (JazzCash black mode, Sadapay/Nayapay dark receipts, WhatsApp compressed images)
 * are converted into crisp dark-text-on-white-background before Tesseract OCR runs.
 */
async function variantsOf(source: File | string): Promise<(File | string | HTMLCanvasElement)[]> {
  const loaded = await loadDrawableImage(source);
  if (!loaded) return [source];

  const { drawable, width, height } = loaded;
  // Upscale small mobile screenshots up to ~1800px on longest side for sharper OCR glyph edges
  const longest = Math.max(width, height, 1);
  const scale = longest < 1200 ? Math.min(2.25, 1800 / longest) : Math.min(1.5, 2200 / longest);
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = targetW;
  baseCanvas.height = targetH;
  const baseCtx = baseCanvas.getContext('2d');
  if (!baseCtx) return [source];

  baseCtx.drawImage(drawable, 0, 0, targetW, targetH);
  let basePixels: ImageData;
  try {
    basePixels = baseCtx.getImageData(0, 0, targetW, targetH);
  } catch {
    // Tainted cross-origin canvas fallback
    return [source];
  }

  const data = basePixels.data;
  const pixelCount = targetW * targetH;
  const lum = new Uint8Array(pixelCount);
  let sumLum = 0;
  let minLum = 255;
  let maxLum = 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const alpha = data[i + 3] / 255;
    // Composite transparent pixels onto white
    const r = data[i] * alpha + 255 * (1 - alpha);
    const g = data[i + 1] * alpha + 255 * (1 - alpha);
    const b = data[i + 2] * alpha + 255 * (1 - alpha);
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    lum[p] = y;
    sumLum += y;
    if (y < minLum) minLum = y;
    if (y > maxLum) maxLum = y;
  }

  const meanLum = sumLum / Math.max(1, pixelCount);
  const isDarkReceipt = meanLum < 118;
  const span = Math.max(1, maxLum - minLum);

  // Variant 1: Auto-inverted (if dark background) + contrast-stretched grayscale (black text on white)
  const normCanvas = document.createElement('canvas');
  normCanvas.width = targetW;
  normCanvas.height = targetH;
  const normCtx = normCanvas.getContext('2d');

  // Variant 2: High-contrast binarized / adaptive threshold variant (rescues faint grey TID labels on dark/colored cards)
  const binCanvas = document.createElement('canvas');
  binCanvas.width = targetW;
  binCanvas.height = targetH;
  const binCtx = binCanvas.getContext('2d');

  if (normCtx && binCtx) {
    const normImg = normCtx.createImageData(targetW, targetH);
    const binImg = binCtx.createImageData(targetW, targetH);
    // Threshold biased toward keeping thin text strokes dark against white background
    const threshold = 165;

    for (let p = 0, i = 0; p < pixelCount; p++, i += 4) {
      const stretched = Math.round(((lum[p] - minLum) * 255) / span);
      // Ensure background is bright (~255) and text is dark (~0)
      const lightBgVal = isDarkReceipt ? 255 - stretched : stretched;
      // Apply gentle gamma curve to sharpen mid-tone text
      const sharpened = Math.max(0, Math.min(255, Math.round(Math.pow(lightBgVal / 255, 0.85) * 255)));

      normImg.data[i] = normImg.data[i + 1] = normImg.data[i + 2] = sharpened;
      normImg.data[i + 3] = 255;

      const bw = sharpened < threshold ? 0 : 255;
      binImg.data[i] = binImg.data[i + 1] = binImg.data[i + 2] = bw;
      binImg.data[i + 3] = 255;
    }

    normCtx.putImageData(normImg, 0, 0);
    binCtx.putImageData(binImg, 0, 0);

    // For dark receipts, try normalized inverted grayscale FIRST so we don't waste time failing on raw black image
    return isDarkReceipt ? [normCanvas, binCanvas, source] : [normCanvas, source, binCanvas];
  }

  return [source];
}

async function readViaServerOcrApi(
  source: File | string,
  opts?: { staffOverride?: boolean }
): Promise<SlipExtraction | null> {
  if (typeof fetch !== 'function') return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  const endpoint = opts?.staffOverride ? '/api/ocr-slip?staffOverride=1' : '/api/ocr-slip';
  try {
    let res: Response;
    if (typeof source === 'string') {
      res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ imageUrl: source, staffOverride: Boolean(opts?.staffOverride) }),
      });
    } else {
      const fd = new FormData();
      fd.append('file', source);
      if (opts?.staffOverride) fd.append('staffOverride', '1');
      res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
        body: fd,
      });
    }
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data) return null;
    if (data.ocrDisabled) {
      return {
        amountPkr: null,
        reference: null,
        referenceConfidence: null,
        engine: 'DISABLED',
        ocrDisabled: true,
      };
    }
    if (!data.amountPkr && !data.reference) return null;
    return {
      amountPkr: typeof data.amountPkr === 'number' ? data.amountPkr : null,
      reference: typeof data.reference === 'string' ? data.reference : null,
      referenceConfidence: data.referenceConfidence || (data.reference ? 'HIGH' : null),
      engine: data.engine || 'SERVER_TESSERACT',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function readPaymentSlip(
  source: File | string,
  opts?: { staffOverride?: boolean; skipBrowserFallback?: boolean }
): Promise<SlipExtraction> {
  // 1. Primary path: Server-side OCR API (/api/ocr-slip)
  // Uses Groq Qwen-3.8 Vision / xAI Grok Vision / Gemini 2.5 Flash Vision / OCR.space + zero-key Node Tesseract
  const serverResult = await readViaServerOcrApi(source, opts);
  if (serverResult?.ocrDisabled) {
    return serverResult;
  }
  if (serverResult && serverResult.amountPkr !== null && serverResult.reference) {
    return serverResult;
  }
  // When AI Vision already returned a clean result or caller asked not to run heavy browser WASM fallback, return fast
  if (
    opts?.skipBrowserFallback ||
    (serverResult &&
      (serverResult.engine === 'GROQ_VISION' ||
        serverResult.engine === 'XAI_GROK_VISION' ||
        serverResult.engine === 'GEMINI_VISION') &&
      (serverResult.reference || serverResult.amountPkr !== null))
  ) {
    return (
      serverResult || {
        amountPkr: null,
        reference: null,
        referenceConfidence: null,
        engine: null,
      }
    );
  }

  let best: SlipExtraction = serverResult
    ? { ...serverResult }
    : { amountPkr: null, reference: null, referenceConfidence: null, engine: null };

  // 2. Secondary fallback: Self-hosted Browser Canvas + Tesseract (using local /eng.traineddata)
  let worker: any = null;
  try {
    const { createWorker } = await import('tesseract.js');
    worker = await createWorker('eng', 1, {
      langPath: typeof window !== 'undefined' ? window.location.origin : '',
      gzip: false,
    });
    const run = async (): Promise<SlipExtraction> => {
      const variants = await variantsOf(source);
      for (const variant of variants) {
        try {
          const { data } = await worker.recognize(variant as never);
          const found = extractSlip(data?.text || '');
          if (found.amountPkr !== null && best.amountPkr === null) {
            best = { ...best, amountPkr: found.amountPkr, engine: best.engine || 'BROWSER_TESSERACT' };
          }
          if (
            found.reference &&
            (!best.reference || (found.referenceConfidence === 'HIGH' && best.referenceConfidence !== 'HIGH'))
          ) {
            best = {
              ...best,
              reference: found.reference,
              referenceConfidence: found.referenceConfidence,
              engine: best.engine || 'BROWSER_TESSERACT',
            };
          }
          if (best.amountPkr !== null && best.referenceConfidence === 'HIGH') break;
        } catch {
          // Try next preprocessed canvas variant instead of aborting whole OCR pass
        }
      }
      return best;
    };

    return await Promise.race([
      run(),
      new Promise<SlipExtraction>((resolve) =>
        setTimeout(() => resolve(best), READ_TIMEOUT_MS)
      ),
    ]);
  } catch {
    return best;
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
}
