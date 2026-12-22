import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { publicPaymentMethods } from '@/lib/publicPaymentMethods';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  parseNonNegativeNumber,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_UPSELL_STATUSES = [
  'NEW',
  'CONTACTED',
  'HIGH_MONTHLY_SUBSCRIPTION',
  'RANDOM_CHECKS',
  'NOT_INTERESTED',
  'FAKE_ACCOUNT',
  'WILL_PAY_LATER',
  'NEED_DISCOUNT_TRIAL',
  'CONVERTED',
] as const;

async function ensureUpsellTable(sql: ReturnType<typeof getNeonSqlClient>) {
  await sql`
    CREATE TABLE IF NOT EXISTS partner_upsell_leads (
      user_id UUID PRIMARY KEY,
      assigned_agent_id TEXT,
      assigned_agent_name TEXT,
      assigned_at TIMESTAMPTZ,
      contacted_at TIMESTAMPTZ,
      status TEXT NOT NULL DEFAULT 'NEW',
      notes TEXT,
      follow_up_date TEXT,
      updated_by_name TEXT,
      converted_by_agent_id TEXT,
      converted_by_agent_name TEXT,
      converted_at TIMESTAMPTZ,
      converted_amount_pkr NUMERIC DEFAULT 0,
      converted_plan_name TEXT,
      payment_mode TEXT,
      transaction_ref TEXT,
      revenue_recorded BOOLEAN DEFAULT false,
      lead_source_type TEXT DEFAULT 'UNSUBSCRIBED',
      claimed_by_agent BOOLEAN DEFAULT false,
      claimed_at TIMESTAMPTZ,
      commission_rate_percent NUMERIC(5,2) DEFAULT 10.00,
      commission_amount_pkr NUMERIC(12,2) DEFAULT 0,
      account_holder_until TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;
  await sql`
    ALTER TABLE partner_upsell_leads
    ADD COLUMN IF NOT EXISTS converted_by_agent_id TEXT,
    ADD COLUMN IF NOT EXISTS converted_by_agent_name TEXT,
    ADD COLUMN IF NOT EXISTS converted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS converted_amount_pkr NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS converted_plan_name TEXT,
    ADD COLUMN IF NOT EXISTS payment_mode TEXT,
    ADD COLUMN IF NOT EXISTS transaction_ref TEXT,
    ADD COLUMN IF NOT EXISTS revenue_recorded BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS lead_source_type TEXT DEFAULT 'UNSUBSCRIBED',
    ADD COLUMN IF NOT EXISTS claimed_by_agent BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS commission_rate_percent NUMERIC(5,2) DEFAULT 10.00,
    ADD COLUMN IF NOT EXISTS commission_amount_pkr NUMERIC(12,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS account_holder_until TIMESTAMPTZ;
  `.catch(() => {});
  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS assigned_agent_id TEXT,
    ADD COLUMN IF NOT EXISTS assigned_agent_name TEXT,
    ADD COLUMN IF NOT EXISTS account_holder_agent_id TEXT,
    ADD COLUMN IF NOT EXISTS account_holder_agent_name TEXT,
    ADD COLUMN IF NOT EXISTS account_holder_since TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS account_holder_until TIMESTAMPTZ;
  `.catch(() => {});
  await sql`
    ALTER TABLE platform_staff
    ADD COLUMN IF NOT EXISTS commission_rate_percent NUMERIC(5,2) DEFAULT 10.00,
    ADD COLUMN IF NOT EXISTS monthly_target_count INTEGER DEFAULT 10,
    ADD COLUMN IF NOT EXISTS monthly_target_pkr NUMERIC(12,2) DEFAULT 50000;
  `.catch(() => {});
}

/**
 * GET /api/admin/upsell-leads
 * Returns:
 * - Newly Registered Unsubscribed Partners
 * - Expiring Active Partners (expiring within 7 days) + Recently Expired Partners
 * - Converted Partners (with commission figures STRICTLY visible to SUPER_ADMIN only)
 */
export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;
  const isSuperAdmin = session.role === 'SUPER_ADMIN';

  try {
    const sql = getNeonSqlClient();
    await ensureUpsellTable(sql);

    // Send 2-day expiry alarm notifications to partners expiring within 48h (once per 24h)
    try {
      const expiring48h = await sql`
        SELECT id, user_id, plan_name, expires_at
        FROM user_subscriptions
        WHERE status = 'ACTIVE'::subscription_status_enum
          AND expires_at IS NOT NULL
          AND expires_at > NOW()
          AND expires_at <= NOW() + INTERVAL '2 days'
          AND (expiry_reminder_sent_at IS NULL OR expiry_reminder_sent_at < NOW() - INTERVAL '24 hours')
        LIMIT 50;
      `.catch(() => []);
      for (const es of expiring48h) {
        const expStr = new Date(es.expires_at).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
        await sql`UPDATE user_subscriptions SET expiry_reminder_sent_at = NOW() WHERE id = ${es.id}::uuid;`.catch(() => {});
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${es.user_id}::uuid,
            'SUBSCRIPTION_EXPIRING',
            '⚠️ Subscription Expiring Soon',
            ${`Your "${es.plan_name || 'Partner'}" subscription expires on ${expStr}. Renew early so your listings & profile remain live!`},
            '/subscription',
            FALSE
          );
        `.catch(() => {});
      }
    } catch {}

    const rows = await sql`
      SELECT
        u.id,
        u.full_name,
        u.business_name,
        u.phone,
        u.email,
        u.city,
        u.role,
        u.provider_subtype,
        u.created_at,
        u.account_holder_agent_id,
        u.account_holder_agent_name,
        u.account_holder_until,
        COALESCE(l_stats.listing_count, 0)::int AS listing_count,
        l_stats.latest_listing_title,
        l_stats.latest_listing_at,
        s.status AS subscription_status,
        s.plan_name AS subscription_plan_name,
        s.amount_paid_pkr AS subscription_amount_pkr,
        s.payment_mode AS subscription_payment_mode,
        s.payment_reference AS subscription_payment_reference,
        s.expires_at AS subscription_expires_at,
        s.created_at AS subscription_created_at,
        CASE
          WHEN s.status::text = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at > NOW() AND s.expires_at <= NOW() + INTERVAL '7 days'
            THEN 'EXPIRING_SOON'
          WHEN s.status::text = 'EXPIRED' OR (s.expires_at IS NOT NULL AND s.expires_at <= NOW())
            THEN 'EXPIRED'
          WHEN s.status::text = 'ACTIVE'
            THEN 'CONVERTED'
          ELSE 'NEW_UNSUBSCRIBED'
        END AS lead_bucket,
        CASE
          WHEN s.expires_at IS NOT NULL
            THEN CEIL(EXTRACT(EPOCH FROM (s.expires_at - NOW())) / 86400.0)::int
          ELSE NULL
        END AS days_until_expiry,
        COALESCE(pul.assigned_agent_id::text, u.assigned_agent_id::text) AS assigned_agent_id,
        COALESCE(pul.assigned_agent_name, u.assigned_agent_name) AS assigned_agent_name,
        pul.assigned_at,
        pul.contacted_at,
        COALESCE(pul.claimed_by_agent, false) AS claimed_by_agent,
        pul.claimed_at,
        COALESCE(
          CASE
            WHEN s.status::text = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at > NOW() AND s.expires_at <= NOW() + INTERVAL '7 days'
              AND COALESCE(pul.status, 'NEW') = 'CONVERTED'
              THEN 'NEW'
            ELSE pul.status
          END,
          CASE WHEN s.status::text = 'ACTIVE' THEN 'CONVERTED' ELSE 'NEW' END
        ) AS upsell_status,
        pul.notes AS upsell_notes,
        pul.follow_up_date,
        pul.updated_by_name,
        pul.converted_by_agent_id,
        pul.converted_by_agent_name,
        pul.converted_at,
        COALESCE(pul.converted_amount_pkr, s.amount_paid_pkr, 0)::numeric AS converted_amount_pkr,
        COALESCE(pul.converted_plan_name, s.plan_name) AS converted_plan_name,
        COALESCE(pul.payment_mode, s.payment_mode) AS payment_mode,
        COALESCE(pul.transaction_ref, s.payment_reference) AS transaction_ref,
        COALESCE(pul.revenue_recorded, s.status::text = 'ACTIVE', false) AS revenue_recorded,
        COALESCE(pul.commission_rate_percent, 10)::float AS commission_rate_percent,
        COALESCE(pul.commission_amount_pkr, 0)::float AS commission_amount_pkr,
        COALESCE(pul.account_holder_until, u.account_holder_until, s.expires_at) AS holder_until,
        pul.updated_at AS upsell_updated_at
      FROM users u
      LEFT JOIN LATERAL (
        SELECT status, plan_name, amount_paid_pkr, payment_mode, payment_reference, expires_at, created_at
        FROM user_subscriptions
        WHERE user_id = u.id
        ORDER BY (status = 'ACTIVE') DESC, expires_at DESC NULLS LAST, created_at DESC
        LIMIT 1
      ) s ON true
      LEFT JOIN LATERAL (
        SELECT
          (
            (SELECT COUNT(*) FROM vehicle_listings WHERE owner_id = u.id) +
            (SELECT COUNT(*) FROM intercity_trips WHERE provider_id = u.id) +
            (SELECT COUNT(*) FROM shuttle_routes WHERE provider_id = u.id) +
            (SELECT COUNT(*) FROM mover_listings WHERE provider_id = u.id) +
            (SELECT COUNT(*) FROM chauffeur_profiles WHERE user_id = u.id)
          )::int AS listing_count,
          COALESCE(
            (SELECT MAX(title) FROM vehicle_listings WHERE owner_id = u.id),
            (SELECT MAX(origin_city || ' to ' || destination_city) FROM intercity_trips WHERE provider_id = u.id),
            (SELECT MAX(route_name) FROM shuttle_routes WHERE provider_id = u.id),
            (SELECT MAX(company_name) FROM mover_listings WHERE provider_id = u.id)
          ) AS latest_listing_title,
          (SELECT MAX(created_at) FROM vehicle_listings WHERE owner_id = u.id) AS latest_listing_at
      ) l_stats ON true
      LEFT JOIN partner_upsell_leads pul ON pul.user_id = u.id
      WHERE u.deleted_at IS NULL
        AND u.role IN ('LISTER', 'DRIVER', 'PROVIDER')
        AND (
          s.status IS NULL
          OR s.status::text <> 'ACTIVE'
          OR (s.expires_at IS NOT NULL AND s.expires_at <= NOW() + INTERVAL '7 days')
          OR pul.status = 'CONVERTED'
        )
      ORDER BY
        CASE
          WHEN s.status::text = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at > NOW() AND s.expires_at <= NOW() + INTERVAL '7 days' THEN 0
          WHEN COALESCE(pul.status, '') = 'CONVERTED' THEN 3
          WHEN COALESCE(l_stats.listing_count, 0) > 0 THEN 1
          ELSE 2
        END ASC,
        s.expires_at ASC NULLS LAST,
        u.created_at DESC
      LIMIT 400;
    `;

    // Privacy & RBAC rule:
    // - Agents can see their own assigned/claimed/converted leads AND unassigned leads (so they can claim/take over leads!).
    // - Commission percentages & commission PKR amounts are STRICTLY stripped for non-SUPER_ADMIN!
    const sanitizedLeads = rows
      .filter((r: any) => {
        if (isSuperAdmin) return true;
        const isUnassignedOpen = !r.assigned_agent_id && r.upsell_status !== 'CONVERTED';
        const isMine =
          r.assigned_agent_id === session.id ||
          r.converted_by_agent_id === session.id ||
          r.account_holder_agent_id === session.id;
        return isUnassignedOpen || isMine;
      })
      .map((r: any) => {
        if (isSuperAdmin) return r;
        const {
          commission_rate_percent,
          commission_amount_pkr,
          ...safeLead
        } = r;
        return safeLead;
      });

    const [agents, plans, paymentSettings] = await Promise.all([
      isSuperAdmin
        ? sql`
            SELECT id, full_name, username, email, phone, desk, city, is_active,
                   COALESCE(commission_rate_percent, 10)::float AS commission_rate_percent,
                   COALESCE(monthly_target_count, 10)::int AS monthly_target_count,
                   COALESCE(monthly_target_pkr, 50000)::float AS monthly_target_pkr
            FROM platform_staff
            WHERE is_active = true AND role = 'AGENT'
            ORDER BY full_name ASC;
          `.catch(() => [])
        : sql`
            SELECT id, full_name, username, desk, city, is_active
            FROM platform_staff
            WHERE id::text = ${session.id}
            LIMIT 1;
          `.catch(() => []),
      sql`
        SELECT id, plan_name, price_pkr, COALESCE(max_listings_quota, 1)::int AS max_quota, COALESCE(duration_days, 30)::int AS duration_days, target_role
        FROM subscription_plans
        WHERE is_active = true
        ORDER BY display_order ASC, price_pkr ASC;
      `.catch(() => []),
      sql`
        SELECT value FROM system_settings WHERE key = 'payment_methods' LIMIT 1;
      `.catch(() => []),
    ]);

    return NextResponse.json(
      {
        success: true,
        leads: sanitizedLeads,
        agents,
        plans,
        paymentMethodsConfig: paymentSettings[0]?.value ? publicPaymentMethods(paymentSettings[0].value) : null,
        viewerRole: session.role,
        viewerId: session.id,
        viewerName: session.name || session.email || 'Staff',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to fetch upsell follow-up leads.');
  }
}

/**
 * PATCH /api/admin/upsell-leads
 * - SUPER_ADMIN: Assign lead to Agent (sends instant DB notification to Agent), edit commission rate, or update call status
 * - AGENT: Claim / Take Over an unassigned lead (locks ownership to that Agent), or update call outcome / conversion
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

    const {
      action,
      userId,
      agentId,
      commissionRatePercent,
      monthlyTargetCount,
      monthlyTargetPkr,
      assignedAgentId,
      assignedAgentName,
      status,
      notes,
      followUpDate,
      paymentMode,
      transactionRef,
      planId,
      planName,
      amountPkr,
    } = body as Record<string, unknown>;

    const sql = getNeonSqlClient();
    await ensureUpsellTable(sql);

    // 1. SUPER_ADMIN updates an Agent's Commission % or Monthly Target
    if (action === 'UPDATE_AGENT_COMMISSION') {
      if (session.role !== 'SUPER_ADMIN') {
        return jsonError('Forbidden: Only Super Admin can view or configure agent commission rates.', 403);
      }
      if (!isValidUuid(agentId)) {
        return jsonError('Valid agentId UUID is required.', 400);
      }
      const nextRate = Math.min(100, Math.max(0, Number(commissionRatePercent ?? 10) || 0));
      const nextTargetCount = Math.max(1, Math.round(Number(monthlyTargetCount ?? 10) || 10));
      const nextTargetPkr = Math.max(0, Number(monthlyTargetPkr ?? 50000) || 50000);
      const updatedStaff = await sql`
        UPDATE platform_staff
        SET commission_rate_percent = ${nextRate},
            monthly_target_count = ${nextTargetCount},
            monthly_target_pkr = ${nextTargetPkr},
            updated_at = NOW()
        WHERE id = ${String(agentId)}::uuid
        RETURNING id, full_name, commission_rate_percent, monthly_target_count, monthly_target_pkr;
      `;
      return NextResponse.json({ success: true, agent: updatedStaff[0] || null }, { headers: NO_STORE_HEADERS });
    }

    if (!isValidUuid(userId)) {
      return jsonError('Valid userId UUID is required.', 400);
    }

    const partnerRows = await sql`
      SELECT id, full_name, business_name, phone, role, assigned_agent_id, assigned_agent_name
      FROM users
      WHERE id = ${String(userId)}::uuid
      LIMIT 1;
    `;
    const partner = partnerRows[0];
    if (!partner) {
      return jsonError('Partner account not found.', 404);
    }
    const partnerTitle = partner.business_name || partner.full_name || 'Partner';

    // 2. AGENT Claim / Take Over Unassigned Lead
    if (action === 'CLAIM_LEAD') {
      const existing = await sql`SELECT assigned_agent_id, assigned_agent_name FROM partner_upsell_leads WHERE user_id = ${String(userId)}::uuid LIMIT 1;`;
      const currentOwner = existing[0]?.assigned_agent_id || partner.assigned_agent_id;
      if (currentOwner && currentOwner !== session.id && session.role !== 'SUPER_ADMIN') {
        return jsonError(`This lead is already claimed by ${existing[0]?.assigned_agent_name || partner.assigned_agent_name || 'another agent'}.`, 409);
      }
      const claimerName = session.name || session.email || 'Agent';
      await sql`
        UPDATE users
        SET assigned_agent_id = ${isValidUuid(session.id) ? session.id : null}::uuid,
            assigned_agent_name = ${claimerName},
            updated_at = NOW()
        WHERE id = ${String(userId)}::uuid;
      `;
      const claimed = await sql`
        INSERT INTO partner_upsell_leads (
          user_id, assigned_agent_id, assigned_agent_name, assigned_at,
          claimed_by_agent, claimed_at, status, updated_by_name, updated_at
        ) VALUES (
          ${String(userId)}::uuid,
          ${session.id},
          ${claimerName},
          NOW(),
          true,
          NOW(),
          'NEW',
          ${claimerName},
          NOW()
        )
        ON CONFLICT (user_id) DO UPDATE SET
          assigned_agent_id = EXCLUDED.assigned_agent_id,
          assigned_agent_name = EXCLUDED.assigned_agent_name,
          assigned_at = NOW(),
          claimed_by_agent = true,
          claimed_at = NOW(),
          updated_by_name = EXCLUDED.updated_by_name,
          updated_at = NOW()
        RETURNING *;
      `;
      return NextResponse.json({ success: true, record: claimed[0], claimed: true }, { headers: NO_STORE_HEADERS });
    }

    const cleanStatus =
      typeof status === 'string' && VALID_UPSELL_STATUSES.includes(status as any)
        ? status
        : null;

    const cleanNotes = notes !== undefined ? sanitizePlainText(notes, 1000) : null;
    const cleanFollowUp = followUpDate !== undefined ? sanitizePlainText(followUpDate, 40) : null;
    const isAssignAction = session.role === 'SUPER_ADMIN' && assignedAgentId !== undefined;
    const cleanAgentId = isAssignAction ? (assignedAgentId ? sanitizePlainText(assignedAgentId, 80) : null) : undefined;
    const cleanAgentName = isAssignAction ? (assignedAgentName ? sanitizePlainText(assignedAgentName, 120) : null) : undefined;

    const existing = await sql`SELECT * FROM partner_upsell_leads WHERE user_id = ${String(userId)}::uuid LIMIT 1;`;
    const prev = existing[0] || null;

    // If an AGENT calls/updates an unassigned lead directly, auto-claim it to that agent
    const autoClaimForAgent =
      session.role === 'AGENT' &&
      !prev?.assigned_agent_id &&
      !partner.assigned_agent_id;

    const actorName = session.name || session.email || session.role;
    const nextAssignedId =
      cleanAgentId !== undefined
        ? cleanAgentId
        : autoClaimForAgent
        ? session.id
        : (prev?.assigned_agent_id || partner.assigned_agent_id || null);
    const nextAssignedName =
      cleanAgentId !== undefined
        ? cleanAgentName
        : autoClaimForAgent
        ? actorName
        : (prev?.assigned_agent_name || partner.assigned_agent_name || null);
    const nextAssignedAt =
      cleanAgentId !== undefined
        ? (cleanAgentId ? new Date().toISOString() : null)
        : autoClaimForAgent
        ? new Date().toISOString()
        : (prev?.assigned_at || null);

    // Sync users.assigned_agent_id and notify Agent when Super Admin assigns a lead!
    if (isAssignAction || autoClaimForAgent) {
      await sql`
        UPDATE users
        SET assigned_agent_id = ${nextAssignedId && isValidUuid(nextAssignedId) ? nextAssignedId : null}::uuid,
            assigned_agent_name = ${nextAssignedName},
            updated_at = NOW()
        WHERE id = ${String(userId)}::uuid;
      `.catch(() => {});

      if (isAssignAction && cleanAgentId && isValidUuid(cleanAgentId) && cleanAgentId !== prev?.assigned_agent_id) {
        const agentInUsers = await sql`
          SELECT id FROM users WHERE id = ${cleanAgentId}::uuid AND deleted_at IS NULL LIMIT 1;
        `.catch(() => []);
        if (agentInUsers.length > 0) {
          await sql`
            INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
            VALUES (
              ${cleanAgentId}::uuid,
              'LEAD_ASSIGNED',
              '📞 New Partner Lead Assigned to You',
              ${`Super Admin assigned ${partnerTitle} (${partner.role}) to your follow-up queue. Contact and convert to hold this account.`},
              '/agent?tab=followups',
              FALSE
            );
          `.catch(() => {});
        }
      }
    }

    const nextStatus = cleanStatus || prev?.status || 'NEW';
    const nextContactedAt =
      cleanStatus && cleanStatus !== 'NEW'
        ? (prev?.contacted_at || new Date().toISOString())
        : (prev?.contacted_at || null);
    const nextNotes = cleanNotes !== null ? cleanNotes : (prev?.notes || null);
    const nextFollowUp = cleanFollowUp !== null ? cleanFollowUp : (prev?.follow_up_date || null);

    let nextConvertedById = prev?.converted_by_agent_id || null;
    let nextConvertedByName = prev?.converted_by_agent_name || null;
    let nextConvertedAt = prev?.converted_at || null;
    let nextConvertedAmount = Number(prev?.converted_amount_pkr || 0);
    let nextConvertedPlan = prev?.converted_plan_name || null;
    let nextPaymentMode = paymentMode !== undefined ? sanitizePlainText(paymentMode, 80) : (prev?.payment_mode || null);
    let nextTxRef = transactionRef !== undefined ? sanitizePlainText(transactionRef, 120) : (prev?.transaction_ref || null);
    let nextRevenueRecorded = Boolean(prev?.revenue_recorded);
    let nextCommRate = Number(prev?.commission_rate_percent || 10);
    let nextCommAmount = Number(prev?.commission_amount_pkr || 0);
    let nextHolderUntil: string | null = prev?.account_holder_until ? new Date(prev.account_holder_until).toISOString() : null;
    let revenueAddedNow = false;

    if (cleanStatus === 'CONVERTED') {
      const creditAgentId = nextAssignedId || session.id;
      const creditAgentName = nextAssignedName || actorName;
      nextConvertedById = creditAgentId;
      nextConvertedByName = creditAgentName;
      nextConvertedAt = new Date().toISOString();

      if (creditAgentId && isValidUuid(creditAgentId)) {
        const staffRateRows = await sql`
          SELECT COALESCE(commission_rate_percent, 10)::float AS comm_rate
          FROM platform_staff
          WHERE id = ${creditAgentId}::uuid
          LIMIT 1;
        `.catch(() => []);
        if (staffRateRows[0]) nextCommRate = Number(staffRateRows[0].comm_rate ?? 10);
      }

      const activeSubRows = await sql`
        SELECT id, plan_name, amount_paid_pkr, payment_mode, payment_reference, expires_at
        FROM user_subscriptions
        WHERE user_id = ${String(userId)}::uuid
          AND status = 'ACTIVE'::subscription_status_enum
          AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY expires_at DESC NULLS LAST, created_at DESC
        LIMIT 1;
      `;

      if (activeSubRows.length > 0 || nextRevenueRecorded) {
        nextRevenueRecorded = true;
        if (activeSubRows[0]) {
          nextConvertedAmount = Number(activeSubRows[0].amount_paid_pkr || nextConvertedAmount || 0);
          nextConvertedPlan = activeSubRows[0].plan_name || nextConvertedPlan;
          nextPaymentMode = nextPaymentMode || activeSubRows[0].payment_mode || null;
          nextTxRef = nextTxRef || activeSubRows[0].payment_reference || null;
          nextHolderUntil = activeSubRows[0].expires_at
            ? new Date(activeSubRows[0].expires_at).toISOString()
            : new Date(Date.now() + 30 * 86400000).toISOString();
        }
      } else {
        const parsedAmount = parseNonNegativeNumber(amountPkr, 5_000_000) ?? 0;
        const cleanPlanName = sanitizePlainText(planName, 120) || 'Partner Subscription';
        const validPlanId = isValidUuid(planId) ? String(planId) : null;
        let durationDays = 30;
        let maxQuota = 15;
        if (validPlanId) {
          const pRows = await sql`
            SELECT COALESCE(duration_days, 30)::int AS duration_days, COALESCE(max_listings_quota, 15)::int AS max_quota
            FROM subscription_plans WHERE id = ${validPlanId}::uuid LIMIT 1;
          `.catch(() => []);
          if (pRows[0]) {
            durationDays = Number(pRows[0].duration_days || 30);
            maxQuota = Number(pRows[0].max_quota || 15);
          }
        }
        const expiresAt = new Date(Date.now() + durationDays * 86400000).toISOString();

        await sql`
          INSERT INTO user_subscriptions (
            user_id, plan_id, plan_name, max_quota, amount_paid_pkr,
            payment_mode, payment_reference, status, started_at, expires_at
          ) VALUES (
            ${String(userId)}::uuid,
            ${validPlanId}::uuid,
            ${cleanPlanName},
            ${maxQuota},
            ${parsedAmount},
            ${nextPaymentMode || 'Manual / Agent Verified'},
            ${nextTxRef || `CONV-${Date.now().toString().slice(-6)}`},
            'ACTIVE'::subscription_status_enum,
            NOW(),
            ${expiresAt}::timestamptz
          );
        `;

        nextConvertedAmount = parsedAmount;
        nextConvertedPlan = cleanPlanName;
        nextHolderUntil = expiresAt;
        nextRevenueRecorded = true;
        revenueAddedNow = true;
      }

      nextCommAmount = Math.round((nextConvertedAmount * nextCommRate) / 100);
      const effectiveUntil = nextHolderUntil || new Date(Date.now() + 30 * 86400000).toISOString();

      await sql`
        UPDATE users
        SET account_holder_agent_id = ${creditAgentId},
            account_holder_agent_name = ${creditAgentName},
            account_holder_since = NOW(),
            account_holder_until = ${effectiveUntil}::timestamptz,
            updated_at = NOW()
        WHERE id = ${String(userId)}::uuid;
      `.catch(() => {});
    }

    const upserted = await sql`
      INSERT INTO partner_upsell_leads (
        user_id, assigned_agent_id, assigned_agent_name, assigned_at,
        contacted_at, status, notes, follow_up_date, updated_by_name,
        converted_by_agent_id, converted_by_agent_name, converted_at,
        converted_amount_pkr, converted_plan_name, payment_mode, transaction_ref,
        revenue_recorded, commission_rate_percent, commission_amount_pkr, account_holder_until,
        claimed_by_agent, updated_at
      ) VALUES (
        ${String(userId)}::uuid,
        ${nextAssignedId},
        ${nextAssignedName},
        ${nextAssignedAt},
        ${nextContactedAt},
        ${nextStatus},
        ${nextNotes},
        ${nextFollowUp},
        ${actorName},
        ${nextConvertedById},
        ${nextConvertedByName},
        ${nextConvertedAt},
        ${nextConvertedAmount},
        ${nextConvertedPlan},
        ${nextPaymentMode},
        ${nextTxRef},
        ${nextRevenueRecorded},
        ${nextCommRate},
        ${nextCommAmount},
        ${nextHolderUntil}::timestamptz,
        ${Boolean(autoClaimForAgent || prev?.claimed_by_agent)},
        NOW()
      )
      ON CONFLICT (user_id) DO UPDATE SET
        assigned_agent_id = EXCLUDED.assigned_agent_id,
        assigned_agent_name = EXCLUDED.assigned_agent_name,
        assigned_at = EXCLUDED.assigned_at,
        contacted_at = EXCLUDED.contacted_at,
        status = EXCLUDED.status,
        notes = EXCLUDED.notes,
        follow_up_date = EXCLUDED.follow_up_date,
        updated_by_name = EXCLUDED.updated_by_name,
        converted_by_agent_id = EXCLUDED.converted_by_agent_id,
        converted_by_agent_name = EXCLUDED.converted_by_agent_name,
        converted_at = EXCLUDED.converted_at,
        converted_amount_pkr = EXCLUDED.converted_amount_pkr,
        converted_plan_name = EXCLUDED.converted_plan_name,
        payment_mode = EXCLUDED.payment_mode,
        transaction_ref = EXCLUDED.transaction_ref,
        revenue_recorded = EXCLUDED.revenue_recorded,
        commission_rate_percent = EXCLUDED.commission_rate_percent,
        commission_amount_pkr = EXCLUDED.commission_amount_pkr,
        account_holder_until = EXCLUDED.account_holder_until,
        claimed_by_agent = EXCLUDED.claimed_by_agent,
        updated_at = NOW()
      RETURNING *;
    `;

    const recordOut = { ...upserted[0] };
    if (session.role !== 'SUPER_ADMIN') {
      delete recordOut.commission_rate_percent;
      delete recordOut.commission_amount_pkr;
    }

    return NextResponse.json(
      { success: true, record: recordOut, revenueAddedNow },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to update upsell lead.');
  }
}
