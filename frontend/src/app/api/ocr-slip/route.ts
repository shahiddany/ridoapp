import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import { getNeonSqlClient } from '@/lib/db';
import { extractSlip, isPendingTransactionRef, type SlipExtraction } from '@/lib/paymentSlipOcr';
import { NO_STORE_HEADERS, validateCsrfOrigin, jsonError, sanitizePlainText, requireSession } from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_SLIP_BYTES = 6 * 1024 * 1024; // 6 MB

interface StoredOcrSettings {
  enabled?: boolean;
  autoVerifyAmountOnCheckout?: boolean;
  geminiApiKey?: string;
  groqApiKey?: string;
  xaiApiKey?: string;
  ocrSpaceApiKey?: string;
}

interface ResolvedOcrConfig {
  enabled: boolean;
  autoVerifyAmountOnCheckout: boolean;
  geminiKey: string;
  groqKey: string;
  xaiKey: string;
  ocrSpaceKey: string;
}

let cachedGroqVisionModelId: { modelId: string; expiresAt: number } | null = null;

async function resolveOcrConfig(): Promise<ResolvedOcrConfig> {
  let dbCfg: StoredOcrSettings = {};
  try {
    const sql = getNeonSqlClient();
    const rows = await sql`
      SELECT value FROM system_settings WHERE key = 'ocr_vision_config' LIMIT 1;
    `;
    if (rows[0]?.value && typeof rows[0].value === 'object') {
      dbCfg = rows[0].value as StoredOcrSettings;
    }
  } catch {
    // Non-fatal: fall back to env vars or built-in server Tesseract
  }

  const rawGroqField = (dbCfg.groqApiKey || '').trim();
  const rawXaiField = (dbCfg.xaiApiKey || '').trim();

  // Smart dual support: if user pasted an xAI Grok key (xai-...) into the Grok/Groq field, route it to xAI automatically!
  const xaiKey = (
    rawXaiField ||
    (rawGroqField.startsWith('xai-') ? rawGroqField : '') ||
    process.env.XAI_API_KEY ||
    process.env.GROK_API_KEY ||
    ''
  ).trim();

  const groqKey = (
    (!rawGroqField.startsWith('xai-') ? rawGroqField : '') ||
    process.env.GROQ_API_KEY ||
    ''
  ).trim();

  return {
    enabled: dbCfg.enabled !== false,
    autoVerifyAmountOnCheckout: dbCfg.autoVerifyAmountOnCheckout !== false,
    geminiKey: (
      dbCfg.geminiApiKey ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      ''
    ).trim(),
    groqKey,
    xaiKey,
    ocrSpaceKey: (dbCfg.ocrSpaceApiKey || process.env.OCR_SPACE_API_KEY || '').trim(),
  };
}

function parseJsonReceiptPayload(rawText: string): { amountPkr: number | null; reference: string | null } {
  const cleaned = rawText
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return { amountPkr: null, reference: null };
  try {
    const parsed = JSON.parse(jsonMatch[0]);
    const rawAmt = parsed.amountPkr ?? parsed.amount ?? parsed.paidAmount ?? null;
    let amountPkr: number | null = null;
    if (typeof rawAmt === 'number' && Number.isFinite(rawAmt) && rawAmt > 0) {
      amountPkr = Math.round(rawAmt);
    } else if (typeof rawAmt === 'string') {
      const num = Number(rawAmt.replace(/[^0-9.]/g, ''));
      if (Number.isFinite(num) && num > 0) amountPkr = Math.round(num);
    }

    let reference: string | null = null;
    const rawRef = parsed.reference ?? parsed.transactionId ?? parsed.tid ?? null;
    if (typeof rawRef === 'string') {
      const trimmed = rawRef.trim();
      const candidate = (/^\d{3,6}(?:\s+\d{3,6}){1,3}$/.test(trimmed)
        ? trimmed.replace(/\s+/g, '')
        : trimmed.replace(/\s+/g, '')
      )
        .replace(/^[:#-]+|[:#.,;-]+$/g, '')
        .toUpperCase();
      if (
        candidate.length >= 5 &&
        candidate.length <= 52 &&
        /\d/.test(candidate) &&
        !/^03\d{9}$/.test(candidate) &&
        !/^923\d{9}$/.test(candidate) &&
        !/^PK\d{2}[A-Z]{4}\d{10,16}$/.test(candidate) &&
        !isPendingTransactionRef(candidate)
      ) {
        reference = candidate;
      }
    }
    return { amountPkr, reference };
  } catch {
    return { amountPkr: null, reference: null };
  }
}

// Concise, token-efficient prompt so Groq/Grok OTPM limits (e.g. <= 1000 tokens/min on free tier) are never exceeded
const VISION_RECEIPT_PROMPT = `You are a Pakistani bank & mobile wallet payment receipt OCR extractor (Meezan Bank, Raast, JazzCash, EasyPaisa, HBL, UBL, Bank Alfalah, MCB, Allied, SadaPay, NayaPay, IBFT).
Read the attached payment screenshot character-by-character and return STRICT JSON ONLY (no markdown, no extra fields):
{"amountPkr": <number or null>, "reference": "<exact Transaction ID / TID / Raast ID / Reference or null>"}
Rules:
1. "amountPkr": exact transferred/paid amount in PKR as an integer (ignore account balance, dates like 2026, time like 8:36, watermarks, or fee Rs 0). Example: "PKR 2,300" -> 2300.
2. "reference": copy EVERY single character and repeated letter/digit of the Transaction ID / Raast ID / TID faithfully without dropping doubled letters (for example Raast BIC prefixes like AMEZNPKKA... have TWO K's in PKKA, followed by every digit). Never return a Pakistani mobile phone number (03XXXXXXXXX) or IBAN (PKxx...).`;

async function discoverActiveGroqVisionModels(apiKey: string): Promise<string[]> {
  const defaults = [
    'qwen/qwen3.8-27b',
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'meta-llama/llama-4-maverick-17b-128e-instruct',
  ];
  if (cachedGroqVisionModelId && cachedGroqVisionModelId.expiresAt > Date.now()) {
    return [
      cachedGroqVisionModelId.modelId,
      ...defaults.filter((m) => m !== cachedGroqVisionModelId!.modelId),
    ];
  }
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: 'no-store',
    });
    if (!res.ok) return defaults;
    const json = await res.json().catch(() => null);
    const ids: string[] = Array.isArray(json?.data) ? json.data.map((m: any) => String(m?.id || '')) : [];
    const preferred = [
      'qwen/qwen3.8-27b',
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'meta-llama/llama-4-maverick-17b-128e-instruct',
      ...ids.filter((id) => /vision|vl|qwen3\.8|scout|maverick|pixtral/i.test(id)),
    ].filter((id, idx, arr) => id && arr.indexOf(id) === idx && (ids.length === 0 || ids.includes(id)));
    return preferred.length > 0 ? preferred : defaults;
  } catch {
    return defaults;
  }
}

async function tryGroqVisionOcr(
  apiKey: string,
  buffer: Buffer,
  mimeType: string
): Promise<SlipExtraction | null> {
  if (!apiKey) return null;
  const models = await discoverActiveGroqVisionModels(apiKey);
  const dataUri = `data:${mimeType || 'image/png'};base64,${buffer.toString('base64')}`;

  for (const modelId of models.slice(0, 2)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14_000);
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: modelId,
          temperature: 0,
          // Keep max_completion_tokens low (260) so Groq Free/On-Demand OTPM (1000 tokens/min) never rejects with 429!
          max_completion_tokens: 260,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: VISION_RECEIPT_PROMPT },
                { type: 'image_url', image_url: { url: dataUri, detail: 'high' } },
              ],
            },
          ],
        }),
      });
      if (!res.ok) continue;
      const data = await res.json().catch(() => null);
      const text = data?.choices?.[0]?.message?.content || '';
      if (!text) continue;
      const direct = parseJsonReceiptPayload(text);
      const fallback = extractSlip(text);
      const amountPkr = direct.amountPkr ?? fallback.amountPkr;
      const reference = direct.reference ?? fallback.reference;
      if (amountPkr === null && !reference) continue;

      cachedGroqVisionModelId = {
        modelId,
        expiresAt: Date.now() + 30 * 60 * 1000,
      };
      return {
        amountPkr,
        reference,
        referenceConfidence: reference ? 'HIGH' : null,
        engine: 'GROQ_VISION',
      };
    } catch {
      // Try next vision model candidate
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

async function tryXaiGrokVisionOcr(
  apiKey: string,
  buffer: Buffer,
  mimeType: string
): Promise<SlipExtraction | null> {
  if (!apiKey) return null;
  const dataUri = `data:${mimeType || 'image/png'};base64,${buffer.toString('base64')}`;
  const candidateModels = ['grok-2-vision-1212', 'grok-2-vision-latest', 'grok-vision-beta'];

  for (const modelId of candidateModels) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14_000);
    try {
      const res = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: modelId,
          temperature: 0,
          max_tokens: 260,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: VISION_RECEIPT_PROMPT },
                { type: 'image_url', image_url: { url: dataUri, detail: 'high' } },
              ],
            },
          ],
        }),
      });
      if (!res.ok) continue;
      const data = await res.json().catch(() => null);
      const text = data?.choices?.[0]?.message?.content || '';
      if (!text) continue;
      const direct = parseJsonReceiptPayload(text);
      const fallback = extractSlip(text);
      const amountPkr = direct.amountPkr ?? fallback.amountPkr;
      const reference = direct.reference ?? fallback.reference;
      if (amountPkr === null && !reference) continue;
      return {
        amountPkr,
        reference,
        referenceConfidence: reference ? 'HIGH' : null,
        engine: 'XAI_GROK_VISION',
      };
    } catch {
      // Try next xAI vision model
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

async function tryGeminiVisionOcr(
  apiKey: string,
  buffer: Buffer,
  mimeType: string
): Promise<SlipExtraction | null> {
  if (!apiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14_000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: VISION_RECEIPT_PROMPT },
                {
                  inline_data: {
                    mime_type: mimeType || 'image/png',
                    data: buffer.toString('base64'),
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 260,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text || '').join('\n') || '';
    if (!text) return null;
    const direct = parseJsonReceiptPayload(text);
    const fallback = extractSlip(text);
    const amountPkr = direct.amountPkr ?? fallback.amountPkr;
    const reference = direct.reference ?? fallback.reference;
    if (amountPkr === null && !reference) return null;
    return {
      amountPkr,
      reference,
      referenceConfidence: reference ? 'HIGH' : null,
      engine: 'GEMINI_VISION',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function tryOcrSpaceApi(
  apiKey: string,
  buffer: Buffer,
  mimeType: string
): Promise<SlipExtraction | null> {
  if (!apiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14_000);
  try {
    const fd = new FormData();
    fd.append('apikey', apiKey);
    fd.append('language', 'eng');
    fd.append('OCREngine', '2');
    fd.append('scale', 'true');
    fd.append('isTable', 'true');
    fd.append('base64Image', `data:${mimeType || 'image/png'};base64,${buffer.toString('base64')}`);

    const res = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      body: fd,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const parsedText = Array.isArray(data?.ParsedResults)
      ? data.ParsedResults.map((r: any) => r?.ParsedText || '').join('\n')
      : '';
    if (!parsedText.trim()) return null;
    const extracted = extractSlip(parsedText);
    if (extracted.amountPkr === null && !extracted.reference) return null;
    return {
      ...extracted,
      engine: 'OCR_SPACE',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function runServerTesseractOcr(buffer: Buffer): Promise<SlipExtraction> {
  // Use Function('return require')() so Next.js webpack does NOT intercept or rewrite module loading
  const runtimeRequire = eval('require') as NodeRequire;
  const tesseractPkgPath = path.join(process.cwd(), 'node_modules', 'tesseract.js');
  const { createWorker } = fs.existsSync(tesseractPkgPath)
    ? runtimeRequire(tesseractPkgPath)
    : runtimeRequire('tesseract.js');

  const candidateDirs = [
    path.join(process.cwd(), 'public'),
    process.cwd(),
    path.resolve(process.cwd(), '..'),
  ];
  let localLangPath: string | undefined;
  for (const dir of candidateDirs) {
    try {
      if (fs.existsSync(path.join(dir, 'eng.traineddata'))) {
        localLangPath = dir;
        break;
      }
    } catch {}
  }

  const workerScriptCandidates = [
    path.join(process.cwd(), 'node_modules', 'tesseract.js', 'src', 'worker-script', 'node', 'index.js'),
    path.resolve(process.cwd(), '..', 'node_modules', 'tesseract.js', 'src', 'worker-script', 'node', 'index.js'),
  ];
  const workerPath = workerScriptCandidates.find((p) => {
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  });

  const workerOpts: Record<string, unknown> = {};
  if (workerPath) workerOpts.workerPath = workerPath;
  if (localLangPath) {
    workerOpts.langPath = localLangPath;
    workerOpts.gzip = false;
  }

  const worker = await createWorker('eng', 1, workerOpts);

  try {
    const { data } = await worker.recognize(buffer);
    const found = extractSlip(data?.text || '');
    return {
      ...found,
      engine: 'SERVER_TESSERACT',
    };
  } finally {
    await worker.terminate().catch(() => {});
  }
}

async function loadImageBufferFromInput(
  req: NextRequest
): Promise<
  | { buffer: Buffer; mimeType: string; wantsStaffOverride: boolean }
  | { error: string; status: number }
> {
  const contentType = req.headers.get('content-type') || '';
  const queryStaffOverride = req.nextUrl.searchParams.get('staffOverride') === '1';

  if (contentType.includes('multipart/form-data')) {
    const form = await req.formData();
    const wantsStaffOverride = queryStaffOverride || form.get('staffOverride') === '1';
    const file = form.get('file');
    if (file && typeof (file as Blob).arrayBuffer === 'function') {
      const blob = file as File;
      if (blob.size <= 0 || blob.size > MAX_SLIP_BYTES) {
        return { error: 'Receipt image must be between 1 byte and 6 MB.', status: 400 };
      }
      const arr = await blob.arrayBuffer();
      return {
        buffer: Buffer.from(arr),
        mimeType: sanitizePlainText(blob.type || 'image/png', 60) || 'image/png',
        wantsStaffOverride,
      };
    }
    const urlField = form.get('imageUrl');
    if (typeof urlField === 'string' && urlField.trim()) {
      const fetched = await fetchRemoteOrDataUriBuffer(urlField.trim());
      if ('error' in fetched) return fetched;
      return { ...fetched, wantsStaffOverride };
    }
    return { error: 'No receipt image provided.', status: 400 };
  }

  const body = await req.json().catch(() => null);
  const wantsStaffOverride = queryStaffOverride || Boolean(body?.staffOverride);
  const rawUrl = typeof body?.imageUrl === 'string' ? body.imageUrl.trim() : '';
  if (!rawUrl) {
    return { error: 'imageUrl or file is required.', status: 400 };
  }
  const fetched = await fetchRemoteOrDataUriBuffer(rawUrl);
  if ('error' in fetched) return fetched;
  return { ...fetched, wantsStaffOverride };
}

async function fetchRemoteOrDataUriBuffer(
  rawUrl: string
): Promise<{ buffer: Buffer; mimeType: string } | { error: string; status: number }> {
  if (rawUrl.startsWith('data:image/')) {
    const match = rawUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) return { error: 'Invalid base64 image data URI.', status: 400 };
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length <= 0 || buf.length > MAX_SLIP_BYTES) {
      return { error: 'Receipt image size exceeds 6 MB.', status: 400 };
    }
    return { buffer: buf, mimeType: match[1] };
  }

  if (rawUrl.startsWith('/media/')) {
    const mediaRoot = (process.env.LOCAL_MEDIA_ROOT || '/var/www/rido-media').trim();
    const fsPromises = await import('node:fs/promises');
    const pathMod = await import('node:path');
    const rel = rawUrl.replace(/^\/media\//, '').split('?')[0];
    const resolved = pathMod.resolve(mediaRoot, rel);
    if (!resolved.startsWith(pathMod.resolve(mediaRoot))) {
      return { error: 'Invalid local receipt path.', status: 400 };
    }
    try {
      const buf = await fsPromises.readFile(resolved);
      if (buf.byteLength <= 0 || buf.byteLength > MAX_SLIP_BYTES) {
        return { error: 'Receipt image size exceeds 6 MB.', status: 400 };
      }
      return { buffer: buf, mimeType: 'image/webp' };
    } catch {
      return { error: 'Could not read local receipt image for OCR.', status: 400 };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { error: 'Invalid receipt URL.', status: 400 };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { error: 'Unsupported URL protocol.', status: 400 };
  }
  // Restrict SSRF: only allow trusted image storage hosts (including self-hosted gorido.co)
  const host = parsed.hostname.toLowerCase();
  const isAllowedHost =
    host === 'gorido.co' ||
    host === 'www.gorido.co' ||
    host === 'res.cloudinary.com' ||
    host.endsWith('.cloudinary.com') ||
    host.endsWith('.amazonaws.com') ||
    host.endsWith('.neon.tech');
  if (!isAllowedHost) {
    return { error: 'Untrusted receipt image host.', status: 400 };
  }

  const res = await fetch(parsed.toString(), { cache: 'no-store' });
  if (!res.ok) {
    return { error: 'Could not download receipt image for OCR.', status: 400 };
  }
  const arr = await res.arrayBuffer();
  if (arr.byteLength <= 0 || arr.byteLength > MAX_SLIP_BYTES) {
    return { error: 'Receipt image size exceeds 6 MB.', status: 400 };
  }
  return {
    buffer: Buffer.from(arr),
    mimeType: res.headers.get('content-type') || 'image/png',
  };
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  try {
    const cfg = await resolveOcrConfig();
    const loaded = await loadImageBufferFromInput(req);
    if ('error' in loaded) {
      return jsonError(loaded.error, loaded.status);
    }

    // Master Super Admin Switch: if Receipt OCR is turned OFF, immediately skip public/checkout OCR
    if (!cfg.enabled) {
      let allowStaffManualScan = false;
      if (loaded.wantsStaffOverride) {
        const auth = await requireSession(req);
        if (!auth.error && (auth.session.role === 'SUPER_ADMIN' || auth.session.role === 'AGENT')) {
          allowStaffManualScan = true;
        }
      }
      if (!allowStaffManualScan) {
        return NextResponse.json(
          {
            success: true,
            ocrDisabled: true,
            amountPkr: null,
            reference: null,
            referenceConfidence: null,
            engine: 'DISABLED',
          },
          { headers: NO_STORE_HEADERS }
        );
      }
    }

    const { buffer, mimeType } = loaded;

    let best: SlipExtraction = {
      amountPkr: null,
      reference: null,
      referenceConfidence: null,
      engine: null,
    };

    const mergeResult = (candidate: SlipExtraction | null) => {
      if (!candidate) return;
      if (candidate.amountPkr !== null && best.amountPkr === null) {
        best.amountPkr = candidate.amountPkr;
        best.engine = best.engine || candidate.engine || null;
      }
      if (
        candidate.reference &&
        (!best.reference ||
          (candidate.referenceConfidence === 'HIGH' && best.referenceConfidence !== 'HIGH'))
      ) {
        best.reference = candidate.reference;
        best.referenceConfidence = candidate.referenceConfidence;
        best.engine = candidate.engine || best.engine;
      }
    };

    // Tier 1: xAI Grok Vision (if xai-... key configured)
    if (cfg.xaiKey) {
      mergeResult(await tryXaiGrokVisionOcr(cfg.xaiKey, buffer, mimeType));
    }

    // Tier 2: Groq Cloud Vision (qwen/qwen3.8-27b + dynamic vision model discovery — ~0.3s fast vision extraction)
    if ((best.amountPkr === null || !best.reference) && cfg.groqKey) {
      mergeResult(await tryGroqVisionOcr(cfg.groqKey, buffer, mimeType));
    }

    // Tier 3: Google Gemini 2.5 Flash Vision (if configured)
    if ((best.amountPkr === null || !best.reference) && cfg.geminiKey) {
      mergeResult(await tryGeminiVisionOcr(cfg.geminiKey, buffer, mimeType));
    }

    // Tier 4: OCR.space Engine 2 (if configured)
    if ((best.amountPkr === null || !best.reference) && cfg.ocrSpaceKey) {
      mergeResult(await tryOcrSpaceApi(cfg.ocrSpaceKey, buffer, mimeType));
    }

    // Tier 5: Built-in Zero-Key Server-Side Tesseract OCR fallback
    if (best.amountPkr === null || !best.reference) {
      try {
        mergeResult(await runServerTesseractOcr(buffer));
      } catch (err) {
        console.error('[ocr-slip] Server Tesseract error:', err);
      }
    }

    return NextResponse.json(
      {
        success: true,
        ocrDisabled: false,
        amountPkr: best.amountPkr,
        reference: best.reference,
        referenceConfidence: best.referenceConfidence,
        engine: best.engine || 'SERVER_TESSERACT',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        amountPkr: null,
        reference: null,
        referenceConfidence: null,
        error: 'Could not scan receipt image.',
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }
}
