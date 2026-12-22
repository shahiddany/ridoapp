import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireSession,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  validateRelativeUrl,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const LIST_LIMIT = 30;

let lastNotificationPruneAt = 0;
const PRUNE_INTERVAL_MS = 10 * 60 * 1000;

export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    // Auto-prune notifications older than 90 days (throttled so 5s live polling stays fast)
    const nowMs = Date.now();
    if (nowMs - lastNotificationPruneAt > PRUNE_INTERVAL_MS) {
      lastNotificationPruneAt = nowMs;
      await sql`
        DELETE FROM notifications
        WHERE user_id = ${session.id}::uuid
          AND created_at < NOW() - INTERVAL '90 days';
      `.catch(() => {});
    }

    const rows = await sql`
      SELECT id, type, title, message, link_url, is_read, created_at
      FROM notifications
      WHERE user_id = ${session.id}::uuid
        AND created_at >= NOW() - INTERVAL '90 days'
      ORDER BY created_at DESC
      LIMIT ${LIST_LIMIT};
    `;
    const unreadRows = await sql`
      SELECT COUNT(*)::int AS n FROM notifications
      WHERE user_id = ${session.id}::uuid AND is_read = FALSE;
    `;
    return NextResponse.json(
      { success: true, notifications: rows, unreadCount: Number(unreadRows[0]?.n ?? 0) },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to fetch notifications.');
  }
}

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
    const { targetUserId, type = 'SYSTEM', title, message, linkUrl = '/' } = body as Record<string, unknown>;

    const cleanTitle = sanitizePlainText(title, 150);
    const cleanMessage = sanitizePlainText(message, 600);
    if (!cleanTitle || !cleanMessage) {
      return jsonError('title and message are required.', 400);
    }

    const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    if (targetUserId && targetUserId !== session.id && !isStaff) {
      return jsonError('Forbidden: Only staff can dispatch notifications to other users.', 403);
    }
    const userId = targetUserId ? String(targetUserId) : session.id;
    if (!isValidUuid(userId)) {
      return jsonError('Invalid targetUserId UUID format.', 400);
    }

    const linkCheck = validateRelativeUrl(linkUrl);
    if (!linkCheck.valid) {
      return jsonError(linkCheck.error || 'Invalid linkUrl.', 400);
    }

    const sql = getNeonSqlClient();
    const inserted = await sql`
      INSERT INTO notifications (user_id, type, title, message, link_url)
      VALUES (${userId}::uuid, ${sanitizePlainText(type, 50) || 'SYSTEM'}, ${cleanTitle}, ${cleanMessage}, ${linkCheck.value})
      RETURNING id, type, title, message, link_url, is_read, created_at;
    `;
    return NextResponse.json({ success: true, notification: inserted[0] }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to create notification.');
  }
}

export async function PATCH(req: NextRequest) {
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
    const { notificationId, id, markAllAsRead, markAll } = body as Record<string, unknown>;
    const targetId = notificationId ?? id;
    const sql = getNeonSqlClient();

    if (Boolean(markAllAsRead ?? markAll)) {
      await sql`UPDATE notifications SET is_read = TRUE WHERE user_id = ${session.id}::uuid AND is_read = FALSE;`;
      return NextResponse.json({ success: true, message: 'All notifications marked as read.' }, { headers: NO_STORE_HEADERS });
    }

    if (!isValidUuid(targetId)) {
      return jsonError('Valid notificationId UUID is required.', 400);
    }
    const updated = await sql`
      UPDATE notifications SET is_read = TRUE
      WHERE id = ${targetId}::uuid AND user_id = ${session.id}::uuid
      RETURNING id;
    `;
    if (updated.length === 0) {
      return jsonError('Notification not found.', 404);
    }
    return NextResponse.json({ success: true, message: 'Notification marked as read.' }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update notification.');
  }
}
