import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { pingIndexNowUrls } from '@/lib/seoServer';
import { getSessionFromRequest } from '@/lib/session';
import { isValidYouTubeUrl } from '@/lib/youtubeHelper';
import { checkListingContentSafety } from '@/lib/listingModeration';
import { maskPlate } from '@/lib/plate';
import {
  readPublicFeedCache,
  writePublicFeedCache,
  invalidatePublicFeedCache,
} from '@/lib/publicFeedMicroCache';
import {
  syncFeaturedColumnsAndExpiry,
  checkPartnerFeaturedQuota,
  boostPartnerFeaturedListing,
  resolvePartnerEditModeration,
  notifyPartnerListingModerationDecision,
  validateAndSanitizeImageGallery,
} from '@/lib/featuredHelper';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  parsePositiveNumber,
  parseIntInRange,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/listings/[id] - Fetch detailed vehicle listing from Neon DB
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const { id: listingId } = await Promise.resolve(context.params);
    if (!isValidUuid(listingId)) {
      return jsonError('Invalid listing ID format.', 400);
    }

    const session = await getSessionFromRequest(req);
    const isStaff = session?.role === 'SUPER_ADMIN' || session?.role === 'AGENT';

    const publicItemKey = !session ? `listings:item:${listingId.toLowerCase()}` : null;
    if (publicItemKey) {
      const cached = readPublicFeedCache<any>(publicItemKey);
      if (cached) {
        return NextResponse.json(cached, { headers: NO_STORE_HEADERS });
      }
    }

    const sql = getNeonSqlClient();

    const rows = await sql`
      SELECT
        v.id, v.owner_id, v.title, v.brand, v.model, v.model_year, v.category,
        v.registration_number, v.city, v.pickup_address, v.daily_rate_pkr,
        v.weekly_rate_pkr, v.monthly_rate_pkr, v.with_driver_rate_pkr,
        v.with_driver, COALESCE(v.service_scope, CASE WHEN v.with_driver = true THEN 'BOTH' ELSE 'WITHOUT_DRIVER' END) as service_scope, v.listing_specs,
        v.transmission, v.fuel_type, v.seats, v.color,
        v.description, v.features, v.unavailable_dates,
        v.is_paused, v.pause_reason, v.is_featured, v.approval_status,
        v.moderation_status, v.moderation_note,
        v.image_gallery, v.youtube_url, v.created_at, v.updated_at,
        COALESCE(v.is_top_trusted, false) as is_top_trusted, v.top_trusted_pinned_at,
        u.full_name as owner_name, u.business_name, u.phone as owner_phone, u.city as owner_city,
        u.is_blocked as owner_blocked, u.is_deactivated as owner_deactivated,
        COALESCE(sub.is_verified_partner, false) as is_verified_partner
      FROM vehicle_listings v
      LEFT JOIN users u ON u.id = v.owner_id
      LEFT JOIN LATERAL (
        SELECT (
          s.status = 'ACTIVE'
          AND (s.expires_at IS NULL OR s.expires_at > NOW())
          AND (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
          AND GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
          AND (
            COALESCE(s.includes_verified_badge, false) = true
            OR COALESCE(p.includes_verified_badge, false) = true
          )
        ) AS is_verified_partner
        FROM user_subscriptions s
        LEFT JOIN subscription_plans p ON p.id = s.plan_id
        WHERE s.user_id = v.owner_id
          AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
        ORDER BY (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
        LIMIT 1
      ) sub ON true
      WHERE v.id = ${listingId}::uuid
      LIMIT 1;
    `;

    if (rows.length === 0) {
      return jsonError('Listing not found.', 404);
    }

    const row = rows[0];
    const isOwner = Boolean(session?.id && row.owner_id === session.id);
    if (!isStaff && !isOwner && (row.is_paused || row.owner_blocked || row.owner_deactivated)) {
      return jsonError('Listing not found.', 404);
    }

    const safeRow =
      isStaff || isOwner
        ? row
        : {
            ...row,
            registration_number: row.registration_number
              ? maskPlate(String(row.registration_number))
              : row.registration_number,
          };

    const payload = {
      success: true,
      listing: safeRow,
    };
    if (publicItemKey) {
      writePublicFeedCache(publicItemKey, payload);
    }

    return NextResponse.json(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch listing.');
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  const params = await Promise.resolve(context.params);
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['LISTER', 'PROVIDER', 'SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  if (!isValidUuid(params.id)) {
    return jsonError('Invalid listing ID format.', 400);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      isPaused,
      pauseReason,
      dailyRatePkr,
      weeklyRatePkr,
      monthlyRatePkr,
      registrationNumber,
      pickupAddress,
      title,
      city,
      category,
      transmission,
      seats,
      description,
      youtubeUrl,
      unavailableDates,
      serviceScope,
      withDriver,
      withDriverRatePkr,
      imageGallery,
      moderationStatus,
      moderationNote,
      rejectionReason,
      adTier,
      isFeatured,
    } = body as Record<string, unknown>;

    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';

    const cleanModerationNote =
      isAdmin && (moderationNote !== undefined || rejectionReason !== undefined)
        ? sanitizePlainText(moderationNote ?? rejectionReason, 500)
        : null;

    if (youtubeUrl && String(youtubeUrl).trim() && !isValidYouTubeUrl(String(youtubeUrl))) {
      return jsonError('Only valid YouTube video links are accepted.', 400);
    }

    if (dailyRatePkr !== undefined && parsePositiveNumber(dailyRatePkr, 2_000_000) === null) {
      return jsonError('dailyRatePkr must be positive.', 400);
    }

    const sql = getNeonSqlClient();

    // Enforce granular Agent RBAC permissions for listing actions
    if (session.role === 'AGENT') {
      const { hasStaffPermission } = await import('@/lib/apiSecurity');
      const neededPerms: string[] = [];
      if (moderationStatus !== undefined || moderationNote !== undefined || rejectionReason !== undefined) {
        neededPerms.push('listing.approve', 'listing.reject');
      }
      if (isPaused !== undefined) {
        neededPerms.push('listing.suspend', 'listing.activate');
      }
      if (isFeatured !== undefined || adTier !== undefined) {
        neededPerms.push('platform.featured', 'listing.approve');
      }
      if (neededPerms.length === 0) {
        neededPerms.push('listing.edit');
      }
      const allowed = await hasStaffPermission(sql, session, neededPerms);
      if (!allowed) {
        return jsonError('Forbidden: Your staff account does not have permission for this listing action.', 403);
      }
    }

    const cleanModStatus =
      isAdmin &&
        typeof moderationStatus === 'string' &&
        ['APPROVED', 'PENDING_APPROVAL', 'SUSPICIOUS', 'REJECTED', 'CHANGES_REQUESTED', 'SUSPENDED'].includes(moderationStatus)
        ? moderationStatus
        : null;
    const cleanAdTier =
      isAdmin && typeof adTier === 'string' && ['FEATURED', 'NORMAL'].includes(adTier.toUpperCase())
        ? adTier.toUpperCase()
        : null;

    const isPartnerContentEdit =
      !isAdmin &&
      (title !== undefined ||
        dailyRatePkr !== undefined ||
        weeklyRatePkr !== undefined ||
        monthlyRatePkr !== undefined ||
        registrationNumber !== undefined ||
        pickupAddress !== undefined ||
        withDriverRatePkr !== undefined ||
        transmission !== undefined ||
        seats !== undefined ||
        youtubeUrl !== undefined ||
        serviceScope !== undefined ||
        description !== undefined ||
        city !== undefined ||
        category !== undefined ||
        imageGallery !== undefined);

    if (isPartnerContentEdit) {
      const editSafety = checkListingContentSafety([
        title ? String(title) : '',
        category ? String(category) : '',
        description ? String(description) : '',
      ]);
      if (editSafety.flagged) {
        await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS safety_warning_note TEXT;`.catch(() => { });
        const warningMsg = `Attempted prohibited word(s) on edit: ${editSafety.matchedWords.join(', ')} (${editSafety.reason}) on ${new Date().toISOString().slice(0, 10)}`;
        await sql`
          UPDATE users
          SET listing_approval_mode = 'MANUAL',
              safety_warning_note = ${warningMsg},
              updated_at = NOW()
          WHERE id = ${session.id}::uuid;
        `.catch(() => { });
        return jsonError(
          `⚠️ Harmful or prohibited word(s) detected: "${editSafety.matchedWords.join(', ')}". Please remove these words before saving.`,
          400
        );
      }
    }

    const safeStaffId = isValidUuid(session.id) ? session.id : null;
    await syncFeaturedColumnsAndExpiry(sql, 'vehicle_listings');

    if ((body as Record<string, unknown>).boostAction === true && safeStaffId) {
      const bRes = await boostPartnerFeaturedListing(sql, 'vehicle_listings', params.id, safeStaffId);
      if (!bRes.ok) return jsonError(bRes.error, bRes.status);
      return NextResponse.json(
        {
          success: true,
          listing: bRes.row,
          weeklyBoostsUsed: bRes.weeklyBoostsUsed,
          weeklyBoostQuota: bRes.weeklyBoostQuota,
          remainingBoosts: bRes.remainingBoosts,
          resetsAt: bRes.resetsAt,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const whereAuthorized = isAdmin
      ? sql`id = ${params.id}::uuid`
      : safeStaffId
        ? sql`id = ${params.id}::uuid AND owner_id = ${safeStaffId}::uuid`
        : null;

    if (!whereAuthorized) {
      return jsonError('Unauthorized.', 403);
    }

    let updated: any[] = [];

    if (typeof isFeatured === 'boolean' && !isAdmin) {
      if (isFeatured) {
        const qCheck = await checkPartnerFeaturedQuota(sql, session.id, params.id);
        if (!qCheck.ok) {
          return jsonError(qCheck.error, qCheck.status);
        }
        const featRows = await sql`
          UPDATE vehicle_listings
          SET is_featured = true,
              ad_tier = 'FEATURED',
              featured_activated_at = COALESCE(featured_activated_at, NOW()),
              featured_expires_at = ${qCheck.featuredExpiresAtIso}::timestamptz,
              updated_at = NOW()
          WHERE id = ${params.id}::uuid AND owner_id = ${safeStaffId}::uuid
          RETURNING *;
        `;
        if (featRows.length === 0) {
          return jsonError('Listing not found or unauthorized.', 404);
        }
        return NextResponse.json({ success: true, listing: featRows[0] }, { headers: NO_STORE_HEADERS });
      } else {
        // Keep featured_activated_at intact so deactivating & re-activating cannot jump the queue
        const unfeatRows = await sql`
          UPDATE vehicle_listings
          SET is_featured = false,
              ad_tier = 'NORMAL',
              updated_at = NOW()
          WHERE id = ${params.id}::uuid AND owner_id = ${safeStaffId}::uuid
          RETURNING *;
        `;
        if (unfeatRows.length === 0) {
          return jsonError('Listing not found or unauthorized.', 404);
        }
        return NextResponse.json({ success: true, listing: unfeatRows[0] }, { headers: NO_STORE_HEADERS });
      }
    }

    if (cleanModStatus === 'APPROVED') {
      const ownerSubCheck = await sql`
        SELECT u.role, s.status, s.expires_at
        FROM vehicle_listings v
        LEFT JOIN users u ON u.id = v.owner_id
        LEFT JOIN LATERAL (
          SELECT status, expires_at
          FROM user_subscriptions
          WHERE user_id = v.owner_id
            AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > NOW())) DESC, (status = 'ACTIVE') DESC, expires_at DESC NULLS LAST, created_at DESC
          LIMIT 1
        ) s ON true
        WHERE v.id = ${params.id}::uuid
        LIMIT 1;
      `;
      if (ownerSubCheck.length > 0) {
        const ow = ownerSubCheck[0];
        const isStaffOwner = ow.role === 'SUPER_ADMIN' || ow.role === 'AGENT';
        const hasActiveSub =
          ow.status === 'ACTIVE' &&
          (!ow.expires_at || new Date(ow.expires_at) > new Date());
        if (!isStaffOwner && !hasActiveSub) {
          return jsonError(
            `Cannot approve listing: Partner subscription is ${ow.status || 'PENDING'} (not ACTIVE).`,
            403
          );
        }
      }

      updated = isAdmin
        ? await sql`
            UPDATE vehicle_listings
            SET is_paused = false,
                pause_reason = NULL,
                moderation_status = 'APPROVED',
                moderation_note = NULL,
                approval_status = 'APPROVED',
                is_suspicious = false,
                updated_at = NOW()
            WHERE id = ${params.id}::uuid
            RETURNING *;
          `
        : await sql`
            UPDATE vehicle_listings
            SET is_paused = false,
                pause_reason = NULL,
                moderation_status = 'APPROVED',
                moderation_note = NULL,
                approval_status = 'APPROVED',
                is_suspicious = false,
                updated_at = NOW()
            WHERE id = ${params.id}::uuid AND owner_id = ${safeStaffId}::uuid
            RETURNING *;
          `;

      if (updated.length > 0) {
        const approverName = session.name || session.email || 'Staff';
        const approverRole = session.role;
        const appSource = session.role === 'AGENT' ? 'MANUAL_AGENT' : 'MANUAL_ADMIN';
        await sql`
          UPDATE vehicle_listings
          SET was_previously_approved = true,
              content_edited_since_approval = false,
              published_at = COALESCE(published_at, NOW()),
              approved_at = NOW(),
              approved_by_name = ${approverName},
              approved_by_role = ${approverRole},
              approval_source = ${appSource}
          WHERE id = ${params.id}::uuid;
        `.catch(() => { });
        if (safeStaffId) {
          await sql`
            UPDATE vehicle_listings SET approved_by_id = ${safeStaffId} WHERE id = ${params.id}::uuid;
          `.catch(() => { });
        }
      }
    } else if (cleanModStatus === 'REJECTED') {
      const reasonShort = cleanModerationNote ? sanitizePlainText(cleanModerationNote, 100) : 'Needs revision before publishing';
      updated = await sql`
        UPDATE vehicle_listings
        SET is_paused = true,
            pause_reason = ${reasonShort},
            moderation_status = 'REJECTED',
            moderation_note = ${cleanModerationNote || reasonShort},
            approval_status = 'REJECTED',
            updated_at = NOW()
        WHERE id = ${params.id}::uuid
        RETURNING *;
      `;
      if (updated.length > 0) {
        const approverName = session.name || session.email || 'Staff';
        await sql`
          UPDATE vehicle_listings
          SET approved_at = NOW(),
              approved_by_name = ${approverName},
              approved_by_role = ${session.role}
          WHERE id = ${params.id}::uuid;
        `.catch(() => { });
      }
    } else {
      const resubmitRequested = Boolean((body as Record<string, unknown>).resubmitForApproval);
      const resubmit = await resolvePartnerEditModeration(sql, {
        table: 'vehicle_listings',
        listingId: params.id,
        userId: session.id,
        userRole: session.role,
        isContentEdit: isPartnerContentEdit,
        resubmitRequested,
        listingTitle: title ? sanitizePlainText(title, 120) : 'Rent-a-Car Listing',
      });
      if (!resubmit.ok) {
        return jsonError(resubmit.error || 'Could not re-submit vehicle listing.', resubmit.status || 403);
      }

      const nextModStatus = cleanModStatus || resubmit.nextModerationStatus;
      const nextPaused =
        cleanModStatus && ['CHANGES_REQUESTED', 'SUSPENDED'].includes(cleanModStatus)
          ? true
          : resubmit.nextPaused !== null
            ? resubmit.nextPaused
            : typeof isPaused === 'boolean'
              ? isPaused
              : null;
      const nextPauseReason =
        pauseReason !== undefined
          ? sanitizePlainText(pauseReason, 100)
          : resubmit.shouldResubmit
            ? nextModStatus === 'APPROVED'
              ? null
              : 'Edited — Pending Re-Approval'
            : null;
      const clearModNote = resubmit.clearModerationNote;
      const nextDaily = dailyRatePkr !== undefined ? parsePositiveNumber(dailyRatePkr, 2_000_000) : null;
      const nextWeekly = weeklyRatePkr !== undefined && weeklyRatePkr !== null ? parsePositiveNumber(weeklyRatePkr, 10_000_000) : null;
      const nextMonthly = monthlyRatePkr !== undefined && monthlyRatePkr !== null ? parsePositiveNumber(monthlyRatePkr, 25_000_000) : null;
      const nextReg = registrationNumber !== undefined ? sanitizePlainText(registrationNumber, 40) : null;
      const nextPickupAddr = pickupAddress !== undefined ? sanitizePlainText(pickupAddress, 250) : null;
      const nextTitle = title ? sanitizePlainText(title, 150) : null;
      const nextCity = city ? sanitizePlainText(city, 50) : null;
      const nextCat = category ? sanitizePlainText(category, 50) : null;
      const nextTrans = transmission ? sanitizePlainText(transmission, 20) : null;
      const nextSeats = seats !== undefined ? parseIntInRange(seats, 1, 60) : null;
      const nextDesc = description !== undefined ? sanitizePlainText(description, 2000) : null;
      const nextYt = youtubeUrl !== undefined ? (youtubeUrl ? String(youtubeUrl).trim() : null) : null;
      const nextFeatured = cleanAdTier ? cleanAdTier === 'FEATURED' : null;
      const nextUnavail = Array.isArray(unavailableDates)
        ? unavailableDates.map((d) => sanitizePlainText(d, 30)).filter(Boolean).slice(0, 365)
        : null;
      const scopeRaw = serviceScope ? String(serviceScope).toUpperCase() : '';
      const nextScope = ['WITH_DRIVER', 'WITHOUT_DRIVER', 'BOTH'].includes(scopeRaw) ? scopeRaw : null;
      const nextWithDrv =
        nextScope !== null
          ? nextScope === 'WITH_DRIVER' || nextScope === 'BOTH'
          : typeof withDriver === 'boolean'
          ? withDriver
          : null;
      const nextDrvRate =
        withDriverRatePkr !== undefined && withDriverRatePkr !== null
          ? Number(withDriverRatePkr) >= 0
            ? Number(withDriverRatePkr)
            : null
          : null;

      let nextGallery: string[] | null = null;
      if (imageGallery !== undefined) {
        const gCheck = validateAndSanitizeImageGallery(imageGallery, {
          min: 1,
          max: 5,
          label: 'vehicle picture',
        });
        if (!gCheck.ok) {
          return jsonError(gCheck.error, 400);
        }
        nextGallery = gCheck.images;
      }

      if (nextPaused === false) {
        const ownerSubCheck = await sql`
          SELECT u.role, s.status, s.expires_at
          FROM vehicle_listings v
          JOIN users u ON u.id = v.owner_id
          LEFT JOIN LATERAL (
            SELECT status, expires_at
            FROM user_subscriptions
            WHERE user_id = v.owner_id
              AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            ORDER BY (status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > NOW())) DESC, (status = 'ACTIVE') DESC, expires_at DESC NULLS LAST, created_at DESC
            LIMIT 1
          ) s ON true
          WHERE v.id = ${params.id}::uuid
          LIMIT 1;
        `;
        if (ownerSubCheck.length > 0) {
          const ow = ownerSubCheck[0];
          const isStaffOwner = ow.role === 'SUPER_ADMIN' || ow.role === 'AGENT';
          const hasActiveSub =
            ow.status === 'ACTIVE' && (!ow.expires_at || new Date(ow.expires_at) > new Date());
          if (!isStaffOwner && !hasActiveSub) {
            return jsonError(
              `Cannot unpause listing: Partner subscription is ${ow.status || 'UNSUBSCRIBED'} (not ACTIVE).`,
              403
            );
          }
        }
      }

      updated = isAdmin
        ? await sql`
            UPDATE vehicle_listings
            SET
              is_paused = COALESCE(${nextPaused}::boolean, is_paused),
              pause_reason = COALESCE(${nextPauseReason}::text, pause_reason),
              moderation_status = COALESCE(${nextModStatus}::text, moderation_status),
              approval_status = COALESCE(${nextModStatus}::text, approval_status),
              ad_tier = COALESCE(${cleanAdTier}::text, ad_tier),
              is_featured = COALESCE(${nextFeatured}::boolean, is_featured),
              daily_rate_pkr = COALESCE(${nextDaily}::numeric, daily_rate_pkr),
              weekly_rate_pkr = COALESCE(${nextWeekly}::numeric, weekly_rate_pkr),
              monthly_rate_pkr = COALESCE(${nextMonthly}::numeric, monthly_rate_pkr),
              registration_number = COALESCE(${nextReg}::text, registration_number),
              pickup_address = COALESCE(${nextPickupAddr}::text, pickup_address),
              title = COALESCE(${nextTitle}::text, title),
              city = COALESCE(${nextCity}::text, city),
              category = COALESCE(${nextCat}::text, category),
              transmission = COALESCE(${nextTrans}::text, transmission),
              seats = COALESCE(${nextSeats}::int, seats),
              description = COALESCE(${nextDesc}::text, description),
              youtube_url = COALESCE(${nextYt}::text, youtube_url),
              unavailable_dates = COALESCE(${nextUnavail}::text[], unavailable_dates),
              service_scope = COALESCE(${nextScope}::text, service_scope),
              with_driver = COALESCE(${nextWithDrv}::boolean, with_driver),
              with_driver_rate_pkr = COALESCE(${nextDrvRate}::numeric, with_driver_rate_pkr),
              image_gallery = COALESCE(${nextGallery}::text[], image_gallery),
              updated_at = NOW()
            WHERE id = ${params.id}::uuid
            RETURNING *;
          `
        : await sql`
            UPDATE vehicle_listings
            SET
              is_paused = COALESCE(${nextPaused}::boolean, is_paused),
              pause_reason = CASE WHEN ${nextModStatus === 'APPROVED'} THEN NULL ELSE COALESCE(${nextPauseReason}::text, pause_reason) END,
              moderation_status = COALESCE(${nextModStatus}::text, moderation_status),
              approval_status = COALESCE(${nextModStatus}::text, approval_status),
              moderation_note = CASE WHEN ${clearModNote} THEN NULL ELSE moderation_note END,
              created_at = CASE WHEN ${resubmit.resetCreatedAt} THEN NOW() ELSE created_at END,
              daily_rate_pkr = COALESCE(${nextDaily}::numeric, daily_rate_pkr),
              weekly_rate_pkr = COALESCE(${nextWeekly}::numeric, weekly_rate_pkr),
              monthly_rate_pkr = COALESCE(${nextMonthly}::numeric, monthly_rate_pkr),
              registration_number = COALESCE(${nextReg}::text, registration_number),
              pickup_address = COALESCE(${nextPickupAddr}::text, pickup_address),
              title = COALESCE(${nextTitle}::text, title),
              city = COALESCE(${nextCity}::text, city),
              category = COALESCE(${nextCat}::text, category),
              transmission = COALESCE(${nextTrans}::text, transmission),
              seats = COALESCE(${nextSeats}::int, seats),
              description = COALESCE(${nextDesc}::text, description),
              youtube_url = COALESCE(${nextYt}::text, youtube_url),
              unavailable_dates = COALESCE(${nextUnavail}::text[], unavailable_dates),
              service_scope = COALESCE(${nextScope}::text, service_scope),
              with_driver = COALESCE(${nextWithDrv}::boolean, with_driver),
              with_driver_rate_pkr = COALESCE(${nextDrvRate}::numeric, with_driver_rate_pkr),
              image_gallery = COALESCE(${nextGallery}::text[], image_gallery),
              updated_at = NOW()
            WHERE id = ${params.id}::uuid AND owner_id = ${safeStaffId}::uuid
            RETURNING *;
          `;
    }

    if (updated.length === 0) {
      return jsonError('Listing not found or unauthorized.', 404);
    }

    if (cleanModStatus === 'APPROVED' && updated[0].owner_id) {
      await notifyPartnerListingModerationDecision(sql, {
        partnerUserId: updated[0].owner_id,
        decision: 'APPROVED',
        listingTitle: updated[0].title || 'Vehicle Listing',
        categoryLabel: 'Vehicle Listing',
        linkUrl: '/lister?tab=fleet',
      });
    }

    if (cleanModStatus === 'REJECTED' && updated[0].owner_id) {
      await notifyPartnerListingModerationDecision(sql, {
        partnerUserId: updated[0].owner_id,
        decision: 'REJECTED',
        listingTitle: updated[0].title || 'Vehicle Listing',
        categoryLabel: 'Vehicle Listing',
        linkUrl: '/lister?tab=fleet',
        rejectionReason: cleanModerationNote,
      });
    }

    invalidatePublicFeedCache('listings:');
    if (cleanModStatus === 'APPROVED' && !updated[0].is_paused) {
      void pingIndexNowUrls(['/', '/cars', `/listing/${updated[0].id}`]);
    }
    return NextResponse.json({ success: true, listing: updated[0] }, { headers: NO_STORE_HEADERS });
  } catch (error: any) {
    if (session.role === 'SUPER_ADMIN' || session.role === 'AGENT') {
      const detail = error?.message ? String(error.message).slice(0, 220) : 'Unknown DB error';
      return jsonError(`Failed to update listing: ${detail}`, 500);
    }
    return safeApiError(error, 'Failed to update listing.');
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  const params = await Promise.resolve(context.params);
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['LISTER', 'PROVIDER', 'SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  if (!isValidUuid(params.id)) {
    return jsonError('Invalid listing ID format.', 400);
  }

  try {
    const sql = getNeonSqlClient();

    // Enforce granular Agent RBAC permissions for deleting listings
    if (session.role === 'AGENT') {
      const { hasStaffPermission } = await import('@/lib/apiSecurity');
      const allowed = await hasStaffPermission(sql, session, ['listing.edit', 'listing.suspend']);
      if (!allowed) {
        return jsonError('Forbidden: Your staff account does not have permission to delete listings.', 403);
      }
    }
    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';

    const deleted = await sql`
      DELETE FROM vehicle_listings
      WHERE id = ${params.id}::uuid
        AND (${isAdmin} OR owner_id = ${session.id}::uuid)
      RETURNING id;
    `;

    if (deleted.length === 0) {
      return jsonError('Listing not found or unauthorized.', 404);
    }

    invalidatePublicFeedCache('listings:');
    return NextResponse.json({ success: true, deletedId: params.id }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to delete listing.');
  }
}
