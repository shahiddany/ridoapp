import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { logAuditEvent } from '@/lib/auditLogServer';
import { getClientIp } from '@/lib/rateLimit';
import { reactivateApprovedPartnerListingsOnRenewal } from '@/lib/featuredHelper';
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
  parseNonNegativeNumber,
  parseEnum,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_PAYMENT_DECISIONS = ['CONFIRMED', 'REJECTED', 'PENDING_APPROVAL'] as const;

/**
 * GET /api/payments - Fetch own or admin subscription_payments ledger + active payment_methods
 */
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';

    const [payments, methods] = await Promise.all([
      isStaff
        ? sql`
            SELECT sp.*, u.full_name, u.phone, u.role
            FROM subscription_payments sp
            LEFT JOIN users u ON u.id = sp.user_id
            ORDER BY sp.created_at DESC
            LIMIT 200;
          `
        : sql`
            SELECT * FROM subscription_payments
            WHERE user_id = ${session.id}::uuid
            ORDER BY created_at DESC
            LIMIT 50;
          `,
      sql`SELECT * FROM payment_methods ORDER BY title ASC;`.catch(() => []),
    ]);

    return NextResponse.json({ success: true, payments, paymentMethods: methods }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch payments.');
  }
}

/**
 * POST /api/payments - Submit a subscription payment record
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

    const { subscriptionId, planId, planName, amountPkr, paymentMode, paymentReference, slipUrl, promoCode, notes } =
      body as Record<string, unknown>;

    if (subscriptionId && !isValidUuid(subscriptionId)) return jsonError('Invalid subscriptionId UUID.', 400);
    if (planId && !isValidUuid(planId)) return jsonError('Invalid planId UUID.', 400);

    const parsedAmount = parseNonNegativeNumber(amountPkr, 10_000_000);
    if (parsedAmount === null) {
      return jsonError('amountPkr must be a non-negative number.', 400);
    }

    const cleanRef = sanitizePlainText(paymentReference, 120);
    if (!cleanRef && parsedAmount > 0) {
      return jsonError('paymentReference is required.', 400);
    }

    const hasSlip = slipUrl !== undefined && slipUrl !== null && String(slipUrl).trim() !== '';
    let cleanSlipUrl: string | null = null;
    if (hasSlip) {
      cleanSlipUrl = sanitizeSafeUrl(slipUrl, 1000);
      if (!cleanSlipUrl) {
        return jsonError('Invalid slipUrl. Only https:// or relative / paths are allowed.', 400);
      }
    }

    const sql = getNeonSqlClient();
    const inserted = await sql`
      INSERT INTO subscription_payments (
        user_id, subscription_id, plan_id, plan_name, amount_pkr,
        payment_mode, payment_reference, slip_url, promo_code, status, recorded_by, notes
      ) VALUES (
        ${session.id}::uuid,
        ${isValidUuid(subscriptionId) ? subscriptionId : null}::uuid,
        ${isValidUuid(planId) ? planId : null}::uuid,
        ${planName ? sanitizePlainText(planName, 150) : null},
        ${parsedAmount},
        ${sanitizePlainText(paymentMode, 80) || 'Bank Transfer'},
        ${cleanRef || `PAY-${Date.now().toString().slice(-6)}`},
        ${cleanSlipUrl},
        ${promoCode ? sanitizePlainText(promoCode, 50).toUpperCase() : null},
        'PENDING_APPROVAL',
        ${session.id}::uuid,
        ${notes ? sanitizePlainText(notes, 500) : null}
      )
      RETURNING *;
    `;

    return NextResponse.json({ success: true, payment: inserted[0] }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to record payment.');
  }
}

/**
 * PATCH /api/payments - Verify or reject a subscription payment (Admin/Agent)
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

    const { id, status, rejectionReason, notes } = body as Record<string, unknown>;
    if (!isValidUuid(id)) {
      return jsonError('Valid payment UUID is required.', 400);
    }

    const cleanStatus = parseEnum(status, VALID_PAYMENT_DECISIONS);
    if (!cleanStatus) {
      return jsonError('status must be CONFIRMED, REJECTED, or PENDING_APPROVAL.', 400);
    }

    const sql = getNeonSqlClient();
    const permitted = await hasStaffPermission(sql, session, ['subscription.approve', 'billing.manage']);
    if (!permitted) {
      return jsonError('Forbidden: Staff account lacks payment verification permission.', 403);
    }

    if (cleanStatus === 'CONFIRMED') {
      const existingPay = await sql`
        SELECT id, subscription_id, amount_pkr, payment_reference
        FROM subscription_payments
        WHERE id = ${id}::uuid
        LIMIT 1;
      `.catch(() => []);
      if (existingPay.length === 0) {
        return jsonError('Payment record not found.', 404);
      }
      const payRef = String(existingPay[0].payment_reference || '').trim().toUpperCase();
      const amt = Number(existingPay[0].amount_pkr || 0);
      if (amt > 0 && (!payRef || payRef === 'TID_PENDING' || payRef.includes('PENDING'))) {
        return jsonError('Transaction ID is mandatory before confirming payment.', 400);
      }
      if (amt > 0 && payRef) {
        const dupSub = await sql`
          SELECT id FROM user_subscriptions
          WHERE (${isValidUuid(existingPay[0].subscription_id) ? existingPay[0].subscription_id : null}::uuid IS NULL OR id <> ${isValidUuid(existingPay[0].subscription_id) ? existingPay[0].subscription_id : null}::uuid)
            AND UPPER(TRIM(COALESCE(payment_reference, ''))) = ${payRef}
            AND status <> 'REJECTED'::subscription_status_enum
          LIMIT 1;
        `.catch(() => []);
        if (dupSub.length > 0) {
          return jsonError(`Duplicate Transaction ID "${payRef}" is already recorded on another subscription.`, 409);
        }
      }
    }

    const updated = await sql`
      UPDATE subscription_payments
      SET
        status = ${cleanStatus},
        verified_by = ${session.id}::uuid,
        verified_at = NOW(),
        rejection_reason = ${cleanStatus === 'REJECTED' ? sanitizePlainText(rejectionReason || 'Payment rejected.', 500) : null},
        notes = COALESCE(${notes !== undefined ? sanitizePlainText(notes, 500) : null}, notes),
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *;
    `;

    if (updated.length === 0) {
      return jsonError('Payment record not found.', 404);
    }

    const payment = updated[0];
    if (payment.subscription_id && (cleanStatus === 'CONFIRMED' || cleanStatus === 'REJECTED')) {
      const subStatus = cleanStatus === 'CONFIRMED' ? 'ACTIVE' : 'REJECTED';
      let subscriptionUpdates: Array<{ user_id?: string }> = [];
      let reactivatedCount = 0;
      let isAddonApproval = false;

      if (subStatus === 'REJECTED') {
        subscriptionUpdates = await sql`
          UPDATE user_subscriptions
          SET status = 'REJECTED'::subscription_status_enum,
              approved_by = ${session.id}::uuid,
              rejection_reason = ${payment.rejection_reason},
              updated_at = NOW()
          WHERE id = ${payment.subscription_id}::uuid
          RETURNING user_id;
        `.catch((error: unknown) => {
          console.error('Failed to reject subscription after payment rejection:', error);
          return [];
        });
      } else {
        const subMetaRows = await sql`
          SELECT s.id, s.user_id, COALESCE(s.purchase_type, 'SUBSCRIPTION') AS purchase_type,
                 s.promo_code, s.featured_quota, s.featured_duration_days,
                 s.weekly_boost_quota, s.includes_verified_badge,
                 p.duration_days, p.billing_cycle, p.featured_duration_days AS plan_featured_duration_days
          FROM user_subscriptions s
          LEFT JOIN subscription_plans p ON p.id = s.plan_id
          WHERE s.id = ${payment.subscription_id}::uuid
          LIMIT 1;
        `.catch(() => []);

        const targetRow = subMetaRows[0];
        if (targetRow) {
          isAddonApproval = String(targetRow.purchase_type || 'SUBSCRIPTION').toUpperCase() === 'FEATURED_ADDON';

          if (isAddonApproval) {
            const activeBaseRows = await sql`
              SELECT id, expires_at, featured_quota, weekly_boost_quota, featured_entitlement_expires_at
              FROM user_subscriptions
              WHERE user_id = ${targetRow.user_id}::uuid
                AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
                AND status = 'ACTIVE'::subscription_status_enum
                AND (expires_at IS NULL OR expires_at > NOW())
              ORDER BY expires_at DESC NULLS LAST, created_at DESC
              LIMIT 1;
            `.catch(() => []);
            const baseSub = activeBaseRows[0];
            const addonDurDays = Math.max(1, Number(targetRow.featured_duration_days || 7));
            const addonSlots = Math.max(1, Number(targetRow.featured_quota || 1));
            const addonBoosts = Math.max(1, Number(targetRow.weekly_boost_quota || 3));
            const rawEndMs = Date.now() + addonDurDays * 86_400_000;
            const baseExpMs = baseSub?.expires_at ? new Date(baseSub.expires_at).getTime() : rawEndMs;
            const cappedExpiryIso = new Date(Math.min(rawEndMs, baseExpMs)).toISOString();

            subscriptionUpdates = await sql`
              UPDATE user_subscriptions
              SET status = 'ACTIVE'::subscription_status_enum,
                  approved_by = ${session.id}::uuid,
                  started_at = NOW(),
                  expires_at = ${cappedExpiryIso}::timestamptz,
                  featured_entitlement_expires_at = ${cappedExpiryIso}::timestamptz,
                  rejection_reason = NULL,
                  updated_at = NOW()
              WHERE id = ${payment.subscription_id}::uuid
              RETURNING user_id;
            `.catch(() => []);

            if (baseSub) {
              await sql`
                UPDATE user_subscriptions
                SET featured_quota = CASE
                      WHEN featured_entitlement_expires_at IS NOT NULL AND featured_entitlement_expires_at > NOW()
                      THEN COALESCE(featured_quota, 0) + ${addonSlots}
                      ELSE ${addonSlots}
                    END,
                    weekly_boost_quota = GREATEST(COALESCE(weekly_boost_quota, 0), ${addonBoosts}),
                    includes_verified_badge = true,
                    featured_duration_days = ${addonDurDays},
                    featured_entitlement_expires_at = LEAST(
                      COALESCE(expires_at, ${cappedExpiryIso}::timestamptz),
                      GREATEST(
                        CASE
                          WHEN featured_entitlement_expires_at IS NOT NULL AND featured_entitlement_expires_at > NOW()
                          THEN featured_entitlement_expires_at
                          ELSE ${cappedExpiryIso}::timestamptz
                        END,
                        ${cappedExpiryIso}::timestamptz
                      )
                    ),
                    updated_at = NOW()
                WHERE id = ${baseSub.id}::uuid;
              `.catch(() => {});
            }
          } else {
            const baseD =
              Number(targetRow.duration_days) > 0
                ? Number(targetRow.duration_days)
                : String(targetRow.billing_cycle || '').toUpperCase() === 'ANNUAL'
                ? 365
                : 30;
            let promoExtra = 0;
            if (targetRow.promo_code) {
              if (String(targetRow.promo_code).toUpperCase() === 'FREE_TRIAL_7D') {
                promoExtra = 0;
              } else {
                const pRows = await sql`
                  SELECT extra_duration_days FROM promo_codes WHERE UPPER(code) = ${String(targetRow.promo_code).toUpperCase()} LIMIT 1;
                `.catch(() => []);
                promoExtra = Number(pRows[0]?.extra_duration_days || 0);
              }
            }
            const days =
              String(targetRow.promo_code || '').toUpperCase() === 'FREE_TRIAL_7D'
                ? 7
                : Math.min(1095, Math.max(1, baseD + promoExtra));

            let planFeatDays = Math.max(0, Number(targetRow.featured_duration_days || 0));
            if (planFeatDays <= 0 && Number(targetRow.featured_quota || 0) > 0) {
              planFeatDays = Math.max(1, Number(targetRow.plan_featured_duration_days || 30));
            }

            let stackBaseIso: string | null = null;
            let carryFeaturedQuota = 0;
            let carryWeeklyBoosts = 0;
            let carryFeatExpiresIso: string | null = null;
            if (targetRow.user_id) {
              const activeOthers = await sql`
                SELECT id, expires_at, featured_quota, weekly_boost_quota, includes_verified_badge, featured_entitlement_expires_at
                FROM user_subscriptions
                WHERE user_id = ${targetRow.user_id}::uuid
                  AND id <> ${payment.subscription_id}::uuid
                  AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
                  AND status = 'ACTIVE'::subscription_status_enum
                  AND expires_at IS NOT NULL
                  AND expires_at > NOW()
                ORDER BY expires_at DESC
                LIMIT 1;
              `.catch(() => []);
              if (activeOthers[0]?.expires_at) {
                stackBaseIso = new Date(activeOthers[0].expires_at).toISOString();
                const prevFeatExp = activeOthers[0].featured_entitlement_expires_at
                  ? new Date(activeOthers[0].featured_entitlement_expires_at).getTime()
                  : 0;
                if (Number(activeOthers[0].featured_quota || 0) > 0 && prevFeatExp > Date.now()) {
                  carryFeaturedQuota = Number(activeOthers[0].featured_quota || 0);
                  carryWeeklyBoosts = Number(activeOthers[0].weekly_boost_quota || 0);
                  carryFeatExpiresIso = new Date(prevFeatExp).toISOString();
                }
              }
              await sql`
                UPDATE user_subscriptions
                SET status = 'EXPIRED'::subscription_status_enum, updated_at = NOW()
                WHERE user_id = ${targetRow.user_id}::uuid
                  AND id <> ${payment.subscription_id}::uuid
                  AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
                  AND status = 'ACTIVE'::subscription_status_enum;
              `.catch(() => {});
            }

            const newFeatQuota = Number(targetRow.featured_quota || 0) + carryFeaturedQuota;
            const newBoostQuota = Math.max(Number(targetRow.weekly_boost_quota || 0), carryWeeklyBoosts);
            const newVerified = Boolean(
              newFeatQuota > 0 && (targetRow.includes_verified_badge || carryFeaturedQuota > 0)
            );
            const newSubEndMs =
              (stackBaseIso ? new Date(stackBaseIso).getTime() : Date.now()) + days * 86_400_000;
            let newFeatExpIso: string | null = null;
            if (Number(targetRow.featured_quota || 0) > 0) {
              const effFeatDays = planFeatDays > 0 ? planFeatDays : 30;
              const rawFeatEndMs = Date.now() + effFeatDays * 86_400_000;
              const carriedMs = carryFeatExpiresIso ? new Date(carryFeatExpiresIso).getTime() : 0;
              newFeatExpIso = new Date(Math.min(newSubEndMs, Math.max(rawFeatEndMs, carriedMs))).toISOString();
            } else if (carryFeatExpiresIso) {
              newFeatExpIso = carryFeatExpiresIso;
            }

            subscriptionUpdates = stackBaseIso
              ? await sql`
                  UPDATE user_subscriptions
                  SET status = 'ACTIVE'::subscription_status_enum,
                      approved_by = ${session.id}::uuid,
                      started_at = ${stackBaseIso}::timestamptz,
                      expires_at = ${stackBaseIso}::timestamptz + (${days} * INTERVAL '1 day'),
                      featured_quota = ${newFeatQuota},
                      weekly_boost_quota = ${newBoostQuota},
                      includes_verified_badge = ${newVerified},
                      featured_entitlement_expires_at = ${newFeatExpIso}::timestamptz,
                      has_been_extended = false,
                      extended_days_total = 0,
                      rejection_reason = NULL,
                      updated_at = NOW()
                  WHERE id = ${payment.subscription_id}::uuid
                  RETURNING user_id;
                `.catch((error: unknown) => {
                  console.error('Failed to update stacked subscription after payment verification:', error);
                  return [];
                })
              : await sql`
                  UPDATE user_subscriptions
                  SET status = 'ACTIVE'::subscription_status_enum,
                      approved_by = ${session.id}::uuid,
                      started_at = COALESCE(started_at, NOW()),
                      expires_at = NOW() + (${days} * INTERVAL '1 day'),
                      featured_quota = ${newFeatQuota},
                      weekly_boost_quota = ${newBoostQuota},
                      includes_verified_badge = ${newVerified},
                      featured_entitlement_expires_at = ${newFeatExpIso}::timestamptz,
                      has_been_extended = false,
                      extended_days_total = 0,
                      rejection_reason = NULL,
                      updated_at = NOW()
                  WHERE id = ${payment.subscription_id}::uuid
                  RETURNING user_id;
                `.catch((error: unknown) => {
                  console.error('Failed to update subscription after payment verification:', error);
                  return [];
                });
          }
        }
      }

      if (subscriptionUpdates[0]?.user_id) {
        if (subStatus === 'ACTIVE') {
          reactivatedCount = await reactivateApprovedPartnerListingsOnRenewal(
            sql,
            String(subscriptionUpdates[0].user_id)
          ).catch(() => 0);
        }
        const partnerRows = await sql`
          SELECT role, provider_subtype FROM users WHERE id = ${subscriptionUpdates[0].user_id}::uuid LIMIT 1;
        `.catch((error: unknown) => {
          console.error('Could not resolve subscription recipient role:', error);
          return [];
        });
        const partnerRole = String(partnerRows[0]?.role || '').toUpperCase();
        const partnerSubtype = String(partnerRows[0]?.provider_subtype || '').toUpperCase();
        const linkUrl = subStatus === 'REJECTED'
          ? '/subscription'
          : partnerRole === 'DRIVER'
            ? '/driver?tab=subscription'
            : partnerRole === 'PROVIDER'
              ? partnerSubtype === 'CITY_TO_CITY'
                ? '/intercity?tab=billing'
                : partnerSubtype === 'COMMERCIAL_CARGO'
                  ? '/provider?mode=commercial_cargo&tab=subscription'
                  : '/provider?mode=pick_and_drop&tab=subscription'
              : '/lister?tab=subscription';
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${subscriptionUpdates[0].user_id}::uuid,
            ${subStatus === 'ACTIVE' ? 'SUBSCRIPTION_APPROVED' : 'SUBSCRIPTION_EXPIRING'},
            ${subStatus === 'ACTIVE' ? (isAddonApproval ? 'Featured Ads & Blue Verified Badge Activated ★' : 'Subscription Approved') : 'Subscription Payment Rejected'},
            ${subStatus === 'ACTIVE'
              ? reactivatedCount > 0
                ? `Your subscription payment was confirmed and ${reactivatedCount} previously approved listing(s) have been automatically reactivated.`
                : 'Your subscription payment was confirmed and your plan is active.'
              : `Your subscription payment was rejected: ${payment.rejection_reason || 'Payment rejected.'}`},
            ${linkUrl},
            FALSE
          );
        `.catch((error: unknown) => {
          console.error('Failed to create payment status notification:', error);
        });
      }
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: `PAYMENT_${cleanStatus}`,
      targetResource: 'SUBSCRIPTION_PAYMENT',
      resourceId: payment.id,
      ipAddress: getClientIp(req),
      stateDelta: { status: cleanStatus, amountPkr: payment.amount_pkr },
    }).catch(() => {});

    return NextResponse.json({ success: true, payment }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to verify payment.');
  }
}

/**
 * PUT /api/payments - Super Admin configures receiving bank/wallet payment_methods
 */
export async function PUT(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      methodKey,
      methodType = 'BANK_TRANSFER',
      title,
      accountTitle,
      accountNumber,
      iban,
      bankName,
      instructions,
      isActive = true,
    } = body as Record<string, unknown>;

    const cleanKey = sanitizePlainText(methodKey, 60).toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const cleanTitle = sanitizePlainText(title, 150);
    if (!cleanKey || !cleanTitle) {
      return jsonError('methodKey and title are required.', 400);
    }

    const sql = getNeonSqlClient();
    const saved = await sql`
      INSERT INTO payment_methods (
        method_key, method_type, title, account_title, account_number,
        iban, bank_name, instructions, is_active, updated_at
      ) VALUES (
        ${cleanKey},
        ${sanitizePlainText(methodType, 40) || 'BANK_TRANSFER'},
        ${cleanTitle},
        ${accountTitle ? sanitizePlainText(accountTitle, 150) : null},
        ${accountNumber ? sanitizePlainText(accountNumber, 100) : null},
        ${iban ? sanitizePlainText(iban, 60) : null},
        ${bankName ? sanitizePlainText(bankName, 120) : null},
        ${instructions ? sanitizePlainText(instructions, 1000) : null},
        ${Boolean(isActive)},
        NOW()
      )
      ON CONFLICT (method_key) DO UPDATE SET
        method_type = EXCLUDED.method_type,
        title = EXCLUDED.title,
        account_title = EXCLUDED.account_title,
        account_number = EXCLUDED.account_number,
        iban = EXCLUDED.iban,
        bank_name = EXCLUDED.bank_name,
        instructions = EXCLUDED.instructions,
        is_active = EXCLUDED.is_active,
        updated_at = NOW()
      RETURNING *;
    `;

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'PAYMENT_METHOD_UPSERTED',
      targetResource: 'PAYMENT_METHODS',
      resourceId: saved[0]?.id,
      ipAddress: getClientIp(req),
      stateDelta: { methodKey: cleanKey, isActive: Boolean(isActive) },
    }).catch(() => {});

    return NextResponse.json({ success: true, paymentMethod: saved[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to save payment method.');
  }
}
