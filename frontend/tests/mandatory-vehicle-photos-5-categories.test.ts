import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { validateAndSanitizeImageGallery } from '../src/lib/featuredHelper';
import {
  MAX_UPLOAD_SIZE_BYTES,
  MAX_UPLOAD_SIZE_ERROR_MESSAGE,
  validateImageMagicBytes,
} from '../src/lib/cloudinary';

const ROOT = path.resolve(__dirname, '..');
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Mandatory 1-5 Vehicle Pictures, 3MB Cap, iPhone HEIC & PDF-to-Image Security', () => {
  it('enforces exact 3MB max size constant and user-facing error message', () => {
    expect(MAX_UPLOAD_SIZE_BYTES).toBe(3 * 1024 * 1024);
    expect(MAX_UPLOAD_SIZE_ERROR_MESSAGE).toBe(
      'Image size is large — max 3MB image for upload is allowed.'
    );
  });

  it('rejects 0 photos and >5 photos in validateAndSanitizeImageGallery', () => {
    const zero = validateAndSanitizeImageGallery([], { min: 1, max: 5, label: 'vehicle picture' });
    expect(zero.ok).toBe(false);
    if (!zero.ok) {
      expect(zero.error).toContain('Please upload at least 1');
    }

    const sixUrls = [
      'https://res.cloudinary.com/demo/image/upload/v1/car1.webp',
      'https://res.cloudinary.com/demo/image/upload/v1/car2.webp',
      'https://res.cloudinary.com/demo/image/upload/v1/car3.webp',
      'https://res.cloudinary.com/demo/image/upload/v1/car4.webp',
      'https://res.cloudinary.com/demo/image/upload/v1/car5.webp',
      'https://res.cloudinary.com/demo/image/upload/v1/car6.webp',
    ];
    const overMax = validateAndSanitizeImageGallery(sixUrls, { min: 1, max: 5, label: 'vehicle picture' });
    expect(overMax.ok).toBe(false);
    if (!overMax.ok) {
      expect(overMax.error).toContain('Maximum 5');
    }
  });

  it('accepts 1 to 5 clean raster image URLs (.webp, .jpg, .png)', () => {
    const fiveUrls = [
      'https://res.cloudinary.com/demo/image/upload/v1/car1.webp',
      'https://res.cloudinary.com/demo/image/upload/v1/car2.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/car3.png',
      'https://res.cloudinary.com/demo/image/upload/v1/car4.jpeg',
      'https://res.cloudinary.com/demo/image/upload/v1/car5.webp',
    ];
    const res = validateAndSanitizeImageGallery(fiveUrls, { min: 1, max: 5, label: 'vehicle picture' });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.images).toHaveLength(5);
    }
  });

  it('blocks SVG, raw un-rasterized PDF URLs, blob:, javascript:, and HTML payloads in image_gallery', () => {
    expect(
      validateAndSanitizeImageGallery(['https://evil.example.com/payload.svg'], { min: 1, max: 5 }).ok
    ).toBe(false);

    expect(
      validateAndSanitizeImageGallery(
        ['https://res.cloudinary.com/demo/raw/upload/v1/doc.pdf'],
        { min: 1, max: 5 }
      ).ok
    ).toBe(false);

    expect(
      validateAndSanitizeImageGallery(['javascript:alert(1)'], { min: 1, max: 5 }).ok
    ).toBe(false);

    expect(
      validateAndSanitizeImageGallery(['blob:http://localhost:3000/123'], { min: 1, max: 5 }).ok
    ).toBe(false);
  });

  it('validates iPhone HEIC/HEIF magic bytes and clean PDF while blocking SVG & JS-infected PDFs', () => {
    // Valid iPhone HEIC ftyp box: 4 bytes size + 'ftyp' + 'heic'
    const heicBuf = Buffer.alloc(32);
    heicBuf.writeUInt32BE(24, 0);
    heicBuf.write('ftypheic', 4, 'ascii');
    const heicRes = validateImageMagicBytes(heicBuf);
    expect(heicRes.valid).toBe(true);
    expect(heicRes.extension).toBe('heic');
    expect(heicRes.mimeType).toBe('image/heic');

    // Clean PDF
    const cleanPdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF', 'ascii');
    const pdfRes = validateImageMagicBytes(cleanPdf);
    expect(pdfRes.valid).toBe(true);
    expect(pdfRes.isPdf).toBe(true);
    expect(pdfRes.extension).toBe('pdf');

    // Malicious PDF with embedded /JavaScript
    const evilPdf = Buffer.from('%PDF-1.4\n1 0 obj << /S /JavaScript /JS (app.alert(1)) >> endobj', 'ascii');
    expect(validateImageMagicBytes(evilPdf).valid).toBe(false);

    // Malicious SVG disguised as image
    const svgBuf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>', 'utf8');
    expect(validateImageMagicBytes(svgBuf).valid).toBe(false);
  });

  it('wires VehiclePhotoGalleryUploader across all 5 partner dashboards & admin concierge with signature role themes', () => {
    expect(readSrc('src/app/lister/page.tsx')).toContain('themeTone="emerald"');
    expect(readSrc('src/app/intercity/page.tsx')).toContain('themeTone="teal"');
    expect(readSrc('src/app/driver/page.tsx')).toContain('themeTone="sky"');
    const providerSrc = readSrc('src/app/provider/page.tsx');
    expect(providerSrc).toContain('themeTone="violet"');
    expect(providerSrc).toContain("'orange'");
    expect(readSrc('src/components/ConciergePartnerManagerModal.tsx')).toContain('VehiclePhotoGalleryUploader');
  });
});
