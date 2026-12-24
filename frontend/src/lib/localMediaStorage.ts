/**
 * GoRido Self-Hosted VPS Local Media Storage Engine (`sharp` + `pdftoppm` / `heif-convert`)
 *
 * When `LOCAL_MEDIA_ROOT` is configured (e.g. `/var/www/rido-media` on Hostinger VPS):
 * - Converts JPEG, PNG, WebP, GIF, AVIF, BMP, TIFF, iPhone HEIC/HEIF, and PDF (page 1)
 *   into stripped, auto-oriented, fast-loading WebP images (`max 1600px`, `quality 82`).
 * - Writes directly to Hostinger NVMe disk under `<LOCAL_MEDIA_ROOT>/<folder>/<id>.webp`.
 * - Served directly by Nginx at `/media/<folder>/<id>.webp` (or `${LOCAL_MEDIA_PUBLIC_BASE}/media/...`)
 *   with zero 3rd-party dependency on Cloudinary or external S3!
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp from 'sharp';
import type { AllowedFolder, MagicByteValidationResult, UploadResult } from './cloudinary';

const execFileAsync = promisify(execFile);

export function isLocalVpsMediaEnabled(): boolean {
  return Boolean(process.env.LOCAL_MEDIA_ROOT && process.env.LOCAL_MEDIA_ROOT.trim());
}

async function rasterizePdfFirstPageToPng(pdfBuffer: Buffer): Promise<Buffer> {
  const tmpId = crypto.randomBytes(8).toString('hex');
  const tmpPdf = path.join(os.tmpdir(), `rido_pdf_${tmpId}.pdf`);
  const tmpOutPrefix = path.join(os.tmpdir(), `rido_pdf_${tmpId}_page`);
  const tmpPng = `${tmpOutPrefix}.png`;
  try {
    await fs.writeFile(tmpPdf, pdfBuffer);
    await execFileAsync('pdftoppm', ['-png', '-r', '180', '-f', '1', '-l', '1', '-singlefile', tmpPdf, tmpOutPrefix], {
      timeout: 15000,
    });
    return await fs.readFile(tmpPng);
  } finally {
    await fs.unlink(tmpPdf).catch(() => {});
    await fs.unlink(tmpPng).catch(() => {});
  }
}

async function convertHeicToJpegFallback(heicBuffer: Buffer): Promise<Buffer> {
  const tmpId = crypto.randomBytes(8).toString('hex');
  const tmpHeic = path.join(os.tmpdir(), `rido_heic_${tmpId}.heic`);
  const tmpJpg = path.join(os.tmpdir(), `rido_heic_${tmpId}.jpg`);
  try {
    await fs.writeFile(tmpHeic, heicBuffer);
    await execFileAsync('heif-convert', ['-q', '90', tmpHeic, tmpJpg], { timeout: 15000 });
    return await fs.readFile(tmpJpg);
  } finally {
    await fs.unlink(tmpHeic).catch(() => {});
    await fs.unlink(tmpJpg).catch(() => {});
  }
}

export async function saveBufferToLocalVpsMedia(opts: {
  buffer: Buffer;
  folder: AllowedFolder;
  cleanFilename: string;
  magic: MagicByteValidationResult;
}): Promise<UploadResult> {
  const mediaRoot = (process.env.LOCAL_MEDIA_ROOT || '/var/www/rido-media').trim();
  const publicBase = (process.env.LOCAL_MEDIA_PUBLIC_BASE || '').trim().replace(/\/$/, '');

  const baseName = opts.cleanFilename.replace(/\.[^/.]+$/, '').slice(0, 60) || 'image';
  const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const fileBasename = `${baseName}_${uniqueSuffix}.webp`;

  const targetDir = path.resolve(mediaRoot, opts.folder);
  const resolvedRoot = path.resolve(mediaRoot);
  if (!targetDir.startsWith(resolvedRoot)) {
    return {
      success: false,
      url: '',
      secureUrl: '',
      publicId: '',
      format: '',
      bytes: 0,
      folder: opts.folder,
      error: 'Invalid storage path.',
    };
  }

  await fs.mkdir(targetDir, { recursive: true });

  let sourceBuffer = opts.buffer;
  if (opts.magic.isPdf) {
    sourceBuffer = await rasterizePdfFirstPageToPng(opts.buffer);
  }

  let webpBuffer: Buffer;
  let width: number | undefined;
  let height: number | undefined;

  try {
    const out = await sharp(sourceBuffer, { failOn: 'none' })
      .rotate() // auto-orient EXIF & strip metadata by default
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    webpBuffer = out.data;
    width = out.info.width;
    height = out.info.height;
  } catch (err) {
    if (opts.magic.extension === 'heic') {
      const jpgBuf = await convertHeicToJpegFallback(opts.buffer);
      const out = await sharp(jpgBuf, { failOn: 'none' })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      webpBuffer = out.data;
      width = out.info.width;
      height = out.info.height;
    } else {
      throw err;
    }
  }

  const destFile = path.join(targetDir, fileBasename);
  await fs.writeFile(destFile, webpBuffer);

  const publicId = `${opts.folder}/${fileBasename.replace(/\.webp$/, '')}`;
  const relativeUrl = `/media/${opts.folder}/${fileBasename}`;
  const finalUrl = publicBase ? `${publicBase}${relativeUrl}` : relativeUrl;

  return {
    success: true,
    url: finalUrl,
    secureUrl: finalUrl,
    publicId,
    format: 'webp',
    bytes: webpBuffer.length,
    width,
    height,
    folder: opts.folder,
  };
}

/**
 * Prevents multi-megabyte `data:image/...;base64,...` strings from ever entering PostgreSQL!
 * If local VPS media storage is enabled, converts any `data:image/...` strings in a gallery array
 * directly into lightweight `/media/<folder>/<id>.webp` files on disk before DB INSERT/UPDATE.
 */
export async function externalizeInlineBase64Images(
  images: string[],
  folder: AllowedFolder = 'safarpk/vehicles'
): Promise<string[]> {
  if (!isLocalVpsMediaEnabled() || !Array.isArray(images) || images.length === 0) {
    return images;
  }
  const out: string[] = [];
  for (const item of images) {
    const str = String(item || '').trim();
    if (str.startsWith('data:image/')) {
      const commaIdx = str.indexOf(',');
      if (commaIdx !== -1) {
        try {
          const buf = Buffer.from(str.slice(commaIdx + 1), 'base64');
          const saved = await saveBufferToLocalVpsMedia({
            buffer: buf,
            folder,
            cleanFilename: 'inline_photo.webp',
            magic: { valid: true, mimeType: 'image/webp', extension: 'webp' },
          });
          if (saved.success && saved.secureUrl) {
            out.push(saved.secureUrl);
            continue;
          }
        } catch (err) {
          console.warn('[LocalMediaStorage] Inline base64 externalize fallback:', err);
        }
      }
    }
    out.push(str);
  }
  return out;
}
