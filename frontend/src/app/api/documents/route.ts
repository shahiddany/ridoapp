import { NextRequest, NextResponse } from 'next/server';
import { encryptPii } from '@/lib/piiCrypto';
import { getNeonSqlClient } from '@/lib/db';
import { logAuditEvent } from '@/lib/auditLogServer';
import { getClientIp } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireSession,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  hasStaffPermission,
  sanitizePlainText,
  sanitizeSafeUrl,
  parseEnum,
  parseIsoDate,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_DOC_TYPES = [
  'CNIC',
  'CNIC_FRONT',
  'CNIC_BACK',
  'LICENSE',
  'NTN',
  'SMART_CARD',
  'TRADE_LICENSE',
  'PAYMENT_SLIP',
] as const;

const VALID_KYC_DECISIONS = ['VERIFIED', 'REJECTED', 'PENDING_APPROVAL'] as const;

/**
 * GET /api/documents - Own KYC documents, or staff verification queue
 */
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const { searchParams } = new URL(req.url);
    const userIdParam = searchParams.get('userId');
    const statusParam = searchParams.get('status');

    if (userIdParam && !isValidUuid(userIdParam)) {
      return jsonError('Invalid userId UUID format.', 400);
    }

    const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    if (userIdParam && userIdParam !== session.id && !isStaff) {
      return jsonError('Forbidden: You can only view your own documents.', 403);
    }

    const sql = getNeonSqlClient();

    if (isStaff && !userIdParam) {
      const canView = await hasStaffPermission(sql, session, ['driver.verify_docs', 'customer.verify_kyc', 'customer.view']);
      if (!canView) {
        return jsonError('Forbidden: Staff account lacks document review permissions.', 403);
      }

      const cleanStatus = statusParam ? parseEnum(statusParam, VALID_KYC_DECISIONS) : null;
      const rows = cleanStatus
        ? await sql`
            SELECT d.*, u.full_name, u.phone, u.role, u.city, u.kyc_status as user_kyc_status
            FROM user_documents d
            JOIN users u ON u.id = d.user_id
            WHERE d.verification_status = ${cleanStatus}::kyc_status_enum
            ORDER BY d.created_at DESC
            LIMIT 200;
          `
        : await sql`
            SELECT d.*, u.full_name, u.phone, u.role, u.city, u.kyc_status as user_kyc_status
            FROM user_documents d
            JOIN users u ON u.id = d.user_id
            ORDER BY d.created_at DESC
            LIMIT 200;
          `;
      return NextResponse.json({ success: true, documents: rows, count: rows.length }, { headers: NO_STORE_HEADERS });
    }

    const targetId = userIdParam || session.id;
    const docs = await sql`
      SELECT id, user_id, document_type, document_file_url, document_number,
             extracted_metadata, verification_status, verified_at, rejection_reason,
             issue_date, expiry_date, is_locked, created_at, updated_at
      FROM user_documents
      WHERE user_id = ${targetId}::uuid
      ORDER BY created_at DESC
      LIMIT 50;
    `;

    return NextResponse.json({ success: true, documents: docs, count: docs.length }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch KYC documents.');
  }
}

/**
 * POST /api/documents - Submit or update a KYC verification document
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      documentType,
      documentFileUrl,
      documentNumber,
      issueDate,
      expiryDate,
      extractedMetadata,
      showroomAddress,
      gpsLocation,
    } = body as Record<string, unknown>;

    const cleanType = parseEnum(documentType, VALID_DOC_TYPES);
    if (!cleanType) {
      return jsonError('Valid documentType is required.', 400);
    }

    const cleanUrl = sanitizeSafeUrl(documentFileUrl, 1000);
    if (!cleanUrl) {
      return jsonError('Valid documentFileUrl (https:// or relative / path) is required.', 400);
    }

    const cleanNumber = documentNumber ? sanitizePlainText(documentNumber, 100) : null;
    const cleanIssue = issueDate ? parseIsoDate(issueDate) : null;
    const cleanExpiry = expiryDate ? parseIsoDate(expiryDate) : null;

    if (issueDate && !cleanIssue) return jsonError('Invalid issueDate format (YYYY-MM-DD).', 400);
    if (expiryDate && !cleanExpiry) return jsonError('Invalid expiryDate format (YYYY-MM-DD).', 400);

    const sql = getNeonSqlClient();

    // Prevent overwriting a locked/verified document of the same type
    const lockedCheck = await sql`
      SELECT id FROM user_documents
      WHERE user_id = ${session.id}::uuid
        AND document_type = ${cleanType}
        AND is_locked = true
      LIMIT 1;
    `;
    if (lockedCheck.length > 0) {
      return jsonError('This document has already been verified and locked for security.', 409);
    }

    const inserted = await sql`
      INSERT INTO user_documents (
        user_id, document_type, document_file_url, document_number,
        extracted_metadata, verification_status, issue_date, expiry_date, is_locked
      ) VALUES (
        ${session.id}::uuid,
        ${cleanType},
        ${cleanUrl},
        ${cleanNumber},
        ${extractedMetadata && typeof extractedMetadata === 'object' ? JSON.stringify(extractedMetadata) : null}::jsonb,
        'PENDING_APPROVAL'::kyc_status_enum,
        ${cleanIssue ? cleanIssue.slice(0, 10) : null}::date,
        ${cleanExpiry ? cleanExpiry.slice(0, 10) : null}::date,
        false
      )
      RETURNING *;
    `;

    // Update user KYC status to PENDING_APPROVAL if currently UNVERIFIED/REJECTED + optional showroom details
    await sql`
      UPDATE users
      SET
        kyc_status = CASE WHEN kyc_status IN ('UNVERIFIED', 'REJECTED') THEN 'PENDING_APPROVAL'::kyc_status_enum ELSE kyc_status END,
        showroom_address = COALESCE(${showroomAddress ? sanitizePlainText(showroomAddress, 300) : null}, showroom_address),
        gps_location = COALESCE(${gpsLocation ? sanitizePlainText(gpsLocation, 120) : null}, gps_location),
        updated_at = NOW()
      WHERE id = ${session.id}::uuid;
    `;

    return NextResponse.json({ success: true, document: inserted[0] }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to submit verification document.');
  }
}

/**
 * PATCH /api/documents - Admin/Agent verifies or rejects a KYC document & locks user credential fields
 */
export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const { id, decision, rejectionReason, documentNumber } = body as Record<string, unknown>;
    if (!isValidUuid(id)) {
      return jsonError('Valid document UUID is required.', 400);
    }

    const cleanDecision = parseEnum(decision, VALID_KYC_DECISIONS);
    if (!cleanDecision) {
      return jsonError('decision must be VERIFIED, REJECTED, or PENDING_APPROVAL.', 400);
    }

    const sql = getNeonSqlClient();
    const permitted = await hasStaffPermission(sql, session, ['driver.verify_docs', 'customer.verify_kyc', 'listing.approve']);
    if (!permitted) {
      return jsonError('Forbidden: Staff account lacks KYC verification permission.', 403);
    }

    const isVerified = cleanDecision === 'VERIFIED';
    const updated = await sql`
      UPDATE user_documents
      SET
        verification_status = ${cleanDecision}::kyc_status_enum,
        verified_by = ${session.id}::uuid,
        verified_at = NOW(),
        is_locked = ${isVerified},
        rejection_reason = ${cleanDecision === 'REJECTED' ? sanitizePlainText(rejectionReason || 'Document unclear or invalid.', 500) : null},
        document_number = COALESCE(${documentNumber ? sanitizePlainText(documentNumber, 100) : null}, document_number),
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *;
    `;

    if (updated.length === 0) {
      return jsonError('Document not found.', 404);
    }

    const doc = updated[0];

    // Sync user's KYC status & lock verified CNIC/License/NTN numbers
    if (isVerified) {
      const docTypeUpper = String(doc.document_type || '').toUpperCase();
      const isCnic = docTypeUpper.startsWith('CNIC');
      const isLicense = docTypeUpper === 'LICENSE';
      const isNtn = docTypeUpper === 'NTN';

      await sql`
        UPDATE users
        SET
          kyc_status = 'VERIFIED'::kyc_status_enum,
          cnic_number = CASE WHEN ${isCnic} AND ${Boolean(doc.document_number)} THEN ${encryptPii(doc.document_number)} ELSE cnic_number END,
          cnic_locked = CASE WHEN ${isCnic} THEN true ELSE cnic_locked END,
          license_number = CASE WHEN ${isLicense} AND ${Boolean(doc.document_number)} THEN ${encryptPii(doc.document_number)} ELSE license_number END,
          license_locked = CASE WHEN ${isLicense} THEN true ELSE license_locked END,
          ntn_number = CASE WHEN ${isNtn} AND ${Boolean(doc.document_number)} THEN ${doc.document_number} ELSE ntn_number END,
          updated_at = NOW()
        WHERE id = ${doc.user_id}::uuid;
      `;

      if (isLicense) {
        await sql`
          UPDATE chauffeur_profiles
          SET verified_chauffeur = true, updated_at = NOW()
          WHERE user_id = ${doc.user_id}::uuid;
        `.catch(() => {});
      }
    } else if (cleanDecision === 'REJECTED') {
      await sql`
        UPDATE users
        SET kyc_status = 'REJECTED'::kyc_status_enum, updated_at = NOW()
        WHERE id = ${doc.user_id}::uuid;
      `;
    }

    await sql`
      INSERT INTO notifications (user_id, type, title, message, link_url)
      VALUES (
        ${doc.user_id}::uuid,
        'KYC_UPDATE',
        ${isVerified ? 'KYC Document Approved' : 'KYC Document Needs Attention'},
        ${isVerified ? `Your ${doc.document_type} document has been verified.` : `Your ${doc.document_type} was rejected: ${doc.rejection_reason || 'Please re-upload a clear image.'}`},
        '/verify'
      );
    `.catch(() => {});

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: `KYC_DOC_${cleanDecision}`,
      targetResource: 'USER_DOCUMENT',
      resourceId: doc.id,
      ipAddress: getClientIp(req),
      userAgent: req.headers.get('user-agent') || null,
      stateDelta: { userId: doc.user_id, documentType: doc.document_type, decision: cleanDecision },
    }).catch(() => {});

    return NextResponse.json({ success: true, document: doc }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update document verification.');
  }
}
