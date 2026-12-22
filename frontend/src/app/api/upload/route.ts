import { NextRequest, NextResponse } from 'next/server';
import {
  uploadToCloudinary,
  generateSignedUploadParams,
  validateUploadFolder,
  validateImageMagicBytes,
  sanitizeUploadFilename,
  MAX_UPLOAD_SIZE_BYTES,
  MAX_UPLOAD_SIZE_ERROR_MESSAGE,
  ALLOWED_FOLDERS,
  ALLOWED_MIME_TYPES,
  AllowedFolder,
} from '@/lib/cloudinary';
import { getNeonSqlClient } from '@/lib/db';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireSession,
  validateCsrfOrigin,
  sanitizePlainText,
  parseEnum,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ALLOWED_DOCUMENT_TYPES = [
  'CNIC',
  'CNIC_FRONT',
  'CNIC_BACK',
  'LICENSE',
  'NTN',
  'SMART_CARD',
  'PAYMENT_SLIP',
  'TRADE_LICENSE',
] as const;

/**
 * GET /api/upload - Returns signed upload parameters for authenticated users
 */
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const folder = searchParams.get('folder') || 'safarpk/vehicles';

  if (!validateUploadFolder(folder)) {
    return jsonError(
      `Invalid folder '${sanitizePlainText(folder, 50)}'. Allowed folders: ${ALLOWED_FOLDERS.join(', ')}`,
      400
    );
  }

  try {
    const signedParams = generateSignedUploadParams(folder as AllowedFolder);
    return NextResponse.json(
      {
        success: true,
        data: signedParams,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Failed to generate signed upload parameters.');
  }
}

/**
 * POST /api/upload - Server-side secure file upload with magic byte inspection
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`upload:${session.id}:${clientIp}`, 20, 15 * 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec, 'Upload rate limit exceeded. Please try again later.');
  }

  try {
    const contentType = req.headers.get('content-type') || '';

    // Handle JSON sign-request format if requested
    if (contentType.includes('application/json')) {
      const body = await req.json().catch(() => null);
      if (body && body.action === 'sign') {
        const folder = typeof body.folder === 'string' ? body.folder : 'safarpk/vehicles';
        if (!validateUploadFolder(folder)) {
          return jsonError(`Invalid folder. Allowed: ${ALLOWED_FOLDERS.join(', ')}`, 400);
        }
        const signedParams = generateSignedUploadParams(folder as AllowedFolder);
        return NextResponse.json({ success: true, data: signedParams }, { headers: NO_STORE_HEADERS });
      }
      return jsonError('Unsupported JSON upload action.', 400);
    }

    if (!contentType.includes('multipart/form-data')) {
      return jsonError('Content-Type must be multipart/form-data.', 400);
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const requestedFolder = (formData.get('folder') as string) || 'safarpk/vehicles';

    if (!file || typeof file.arrayBuffer !== 'function') {
      return jsonError('Missing file in request body.', 400);
    }

    if (!validateUploadFolder(requestedFolder)) {
      return jsonError(
        `Invalid folder '${sanitizePlainText(requestedFolder, 50)}'. Permitted folders: ${ALLOWED_FOLDERS.join(', ')}`,
        400
      );
    }

    if (file.size <= 0) {
      return jsonError('Uploaded file is empty.', 400);
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      return jsonError(MAX_UPLOAD_SIZE_ERROR_MESSAGE, 413);
    }

    const normalizedMime = (file.type || '').toLowerCase().trim();
    const normalizedFilename = (file.name || '').toLowerCase().trim();

    if (
      normalizedMime === 'image/svg+xml' ||
      normalizedMime === 'text/html' ||
      normalizedMime.includes('javascript') ||
      normalizedFilename.endsWith('.svg') ||
      normalizedFilename.endsWith('.svgz') ||
      normalizedFilename.endsWith('.html') ||
      normalizedFilename.endsWith('.htm') ||
      normalizedFilename.endsWith('.js') ||
      normalizedFilename.endsWith('.exe') ||
      normalizedFilename.endsWith('.php')
    ) {
      return jsonError(
        'Unsafe file format blocked. SVG, HTML, and executable scripts are strictly prohibited.',
        415
      );
    }

    if (normalizedMime && !(ALLOWED_MIME_TYPES as readonly string[]).includes(normalizedMime)) {
      return jsonError(
        'Unsupported file format. Only authentic image formats (including iPhone HEIC/HEIF, JPG, PNG, WebP, AVIF, GIF, BMP, TIFF) or PDF (converted to image) are permitted.',
        415
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const magicValidation = validateImageMagicBytes(buffer);
    if (!magicValidation.valid) {
      return jsonError(
        magicValidation.error ||
          'Unsupported file format. Only authentic image formats or PDF (converted to image) are permitted.',
        415
      );
    }

    const cleanFilename = sanitizeUploadFilename(file.name);

    const uploadResult = await uploadToCloudinary({
      buffer,
      folder: requestedFolder as AllowedFolder,
      filename: cleanFilename,
      userId: session.id,
    });

    if (!uploadResult.success) {
      console.error('[Upload] Cloudinary upload error:', uploadResult.error);
      return jsonError(
        uploadResult.error || 'Image upload service failed. Please try again.',
        502
      );
    }

    if (requestedFolder === 'safarpk/documents') {
      const rawDocType = formData.get('documentType');
      const docType = parseEnum(rawDocType || 'CNIC', ALLOWED_DOCUMENT_TYPES);
      if (!docType) {
        return jsonError('Invalid documentType specified.', 400);
      }
      const rawDocNumber = formData.get('documentNumber');
      const docNumber = rawDocNumber ? sanitizePlainText(rawDocNumber, 50) : null;

      try {
        const sql = getNeonSqlClient();
        await sql`
          INSERT INTO user_documents (
            user_id,
            document_type,
            document_file_url,
            document_number,
            verification_status
          ) VALUES (
            ${session.id}::uuid,
            ${docType},
            ${uploadResult.secureUrl},
            ${docNumber},
            'PENDING_APPROVAL'
          );
        `;
      } catch (dbErr) {
        console.warn('user_documents persistence notice:', dbErr);
      }
    }

    return NextResponse.json(
      {
        success: true,
        url: uploadResult.url,
        secureUrl: uploadResult.secureUrl,
        publicId: uploadResult.publicId,
        format: uploadResult.format,
        bytes: uploadResult.bytes,
        width: uploadResult.width,
        height: uploadResult.height,
        folder: uploadResult.folder,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Internal server error processing upload.');
  }
}
