import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { logAuditEvent } from '@/lib/auditLogServer';
import { DEFAULT_PARTNER_CITY_POLICY, PartnerCityPolicy } from '@/data/countries';
import { normalizeHelpCenterConfig } from '@/data/helpCenterConfig';
import { DEFAULT_LISTING_MODERATION_POLICY, ListingModerationPolicy } from '@/lib/listingModeration';
import { normalizeFeaturedAddonPolicy } from '@/lib/featuredHelper';
import { getClientIp } from '@/lib/rateLimit';
import { isManualPaymentMethodsInput, publicPaymentMethods } from '@/lib/publicPaymentMethods';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireSession,
  validateCsrfOrigin,
  sanitizePlainText,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

let memorySettingsCache: {
  whatsappVerificationEnabled: boolean;
  partnerCityPolicy: PartnerCityPolicy;
  listingModerationPolicy: ListingModerationPolicy;
  moduleSwitches: Record<string, boolean>;
  platformPolicies: Record<string, unknown>;
  promoAnnouncement: Record<string, unknown> | null;
  docMasterAsk: Record<string, unknown> | null;
  subscriptionFollowupEnabled: boolean;
  updatedAt: string;
  updatedBy: string;
} = {
  whatsappVerificationEnabled: false,
  partnerCityPolicy: DEFAULT_PARTNER_CITY_POLICY,
  listingModerationPolicy: DEFAULT_LISTING_MODERATION_POLICY,
  moduleSwitches: {
    RENT_A_CAR: true,
    HIRE_A_DRIVER: true,
    CITY_TO_CITY: true,
    PICK_AND_DROP: true,
    HOME_SHIFTING: true,
  },
  platformPolicies: {},
  promoAnnouncement: null,
  docMasterAsk: null,
  subscriptionFollowupEnabled: true,
  updatedAt: new Date().toISOString(),
  updatedBy: 'system',
};

const CITY_NAME_REGEX = /^[a-zA-Z\s\-]{2,50}$/;
const COUNTRY_CODE_REGEX = /^[A-Z]{2}$/;

const MANAGED_SETTING_KEYS = [
  'whatsapp_verification',
  'partner_city_policy',
  'module_switches',
  'platform_policies',
  'promo_announcement',
  'doc_master_ask',
  'subscription_followup_enabled',
  'admin_contact_email',
  'category_promo_policies',
  'listing_moderation_policy',
  'payment_methods',
  'country_rules',
  'site_branding',
  'free_trial_policy',
  'featured_addon_policy',
  'help_center_config',
  'ocr_vision_config',
] as const;

const CARD_UPLOAD_POLICIES = ['REQUIRED', 'OPTIONAL', 'HIDDEN'] as const;
const RULE_CATEGORIES = ['carRental', 'pickAndDrop', 'cityToCity', 'homeShifting', 'hireDriver'] as const;

function cleanCountryRules(input: unknown): Record<string, unknown> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const cleaned: Record<string, unknown> = {};
  for (const [rawCode, rawRule] of Object.entries(input as Record<string, unknown>)) {
    const code = sanitizePlainText(rawCode, 10).toUpperCase();
    if (!code || !rawRule || typeof rawRule !== 'object') continue;
    const rule = rawRule as Record<string, unknown>;
    const policy = CARD_UPLOAD_POLICIES.includes(rule.cardUploadPolicy as (typeof CARD_UPLOAD_POLICIES)[number])
      ? rule.cardUploadPolicy
      : 'REQUIRED';
    const categories = (rule.enabledCategories ?? {}) as Record<string, unknown>;
    const enabledCategories: Record<string, boolean> = {};
    for (const cat of RULE_CATEGORIES) {
      enabledCategories[cat] = categories[cat] !== false;
    }
    cleaned[code] = {
      cardUploadPolicy: policy,
      requireNationalId: rule.requireNationalId !== false,
      requireDrivingLicense: rule.requireDrivingLicense !== false,
      enabledCategories,
    };
  }
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

export async function GET() {
  try {
    const sql = getNeonSqlClient();
    const rows = await sql`
      SELECT key, value, updated_at
      FROM system_settings
      WHERE key = ANY(${MANAGED_SETTING_KEYS as unknown as string[]});
    `;

    const extraSettings: Record<string, unknown> = {};

    for (const r of rows) {
      if (r.key === 'whatsapp_verification') {
        memorySettingsCache.whatsappVerificationEnabled = Boolean(r.value?.enabled);
        memorySettingsCache.updatedAt = r.updated_at || memorySettingsCache.updatedAt;
      } else if (r.key === 'partner_city_policy' && r.value) {
        memorySettingsCache.partnerCityPolicy = {
          activeCountry: r.value.activeCountry || 'PK',
          partnerCityMode: r.value.partnerCityMode === 'SELECTED' ? 'SELECTED' : 'ALL',
          allowedPartnerCities: Array.isArray(r.value.allowedPartnerCities)
            ? r.value.allowedPartnerCities
            : DEFAULT_PARTNER_CITY_POLICY.allowedPartnerCities,
          allowCustomCity: Boolean(r.value.allowCustomCity),
          updatedAt: r.updated_at || new Date().toISOString(),
        };
      } else if (r.key === 'module_switches' && r.value) {
        memorySettingsCache.moduleSwitches = r.value;
      } else if (r.key === 'platform_policies' && r.value) {
        memorySettingsCache.platformPolicies = r.value;
      } else if (r.key === 'promo_announcement' && r.value) {
        memorySettingsCache.promoAnnouncement = r.value;
      } else if (r.key === 'doc_master_ask' && r.value) {
        memorySettingsCache.docMasterAsk = r.value;
      } else if (r.key === 'subscription_followup_enabled' && r.value !== undefined) {
        memorySettingsCache.subscriptionFollowupEnabled = Boolean(r.value?.enabled ?? r.value);
      } else if (r.key === 'category_promo_policies') {
        extraSettings.categoryPromoPolicies = r.value;
      } else if (r.key === 'payment_methods') {
        extraSettings.paymentMethods = publicPaymentMethods(r.value);
      } else if (r.key === 'country_rules' && r.value) {
        extraSettings.countryRules = r.value;
      } else if (r.key === 'site_branding' && r.value) {
        extraSettings.siteBranding = r.value;
      } else if (r.key === 'free_trial_policy' && r.value) {
        extraSettings.freeTrialPolicy = r.value;
      } else if (r.key === 'featured_addon_policy' && r.value) {
        extraSettings.featuredAddonPolicy = normalizeFeaturedAddonPolicy(r.value);
      } else if (r.key === 'help_center_config' && r.value) {
        extraSettings.helpCenterConfig = normalizeHelpCenterConfig(r.value);
      } else if (r.key === 'ocr_vision_config' && r.value && typeof r.value === 'object') {
        const gKey = String(r.value.geminiApiKey || '').trim();
        const qKey = String(r.value.groqApiKey || '').trim();
        const xKey = String(r.value.xaiApiKey || '').trim();
        const oKey = String(r.value.ocrSpaceApiKey || '').trim();
        const effectiveGroqOrXai = xKey || qKey || process.env.XAI_API_KEY || process.env.GROK_API_KEY || process.env.GROQ_API_KEY || '';
        const isXaiKey = Boolean(xKey || qKey.startsWith('xai-') || process.env.XAI_API_KEY || process.env.GROK_API_KEY);
        extraSettings.ocrVisionStatus = {
          enabled: r.value.enabled !== false,
          autoVerifyAmountOnCheckout: r.value.autoVerifyAmountOnCheckout !== false,
          hasGeminiKey: Boolean(gKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY),
          geminiMasked: gKey ? `${gKey.slice(0, 5)}••••${gKey.slice(-4)}` : process.env.GEMINI_API_KEY ? 'ENV (.env)' : '',
          hasGroqKey: Boolean(effectiveGroqOrXai),
          groqProvider: effectiveGroqOrXai ? (isXaiKey ? 'XAI_GROK' : 'GROQ_CLOUD') : null,
          groqMasked: (xKey || qKey)
            ? `${(xKey || qKey).slice(0, 5)}••••${(xKey || qKey).slice(-4)}`
            : process.env.XAI_API_KEY || process.env.GROK_API_KEY || process.env.GROQ_API_KEY
            ? 'ENV (.env)'
            : '',
          hasOcrSpaceKey: Boolean(oKey || process.env.OCR_SPACE_API_KEY),
          ocrSpaceMasked: oKey ? `${oKey.slice(0, 4)}••••${oKey.slice(-3)}` : process.env.OCR_SPACE_API_KEY ? 'ENV (.env)' : '',
          builtInTesseractActive: true,
          updatedAt: r.updated_at || null,
        };
      } else if (r.key === 'listing_moderation_policy' && r.value) {
        memorySettingsCache.listingModerationPolicy = {
          autoApprovePaidSubscribers: Boolean(r.value.autoApprovePaidSubscribers),
          autoApproveDelayMinutes: Math.max(0, Number(r.value.autoApproveDelayMinutes || 0)),
          updatedAt: r.updated_at || new Date().toISOString(),
        };
      }
    }

    if (!extraSettings.helpCenterConfig) {
      extraSettings.helpCenterConfig = normalizeHelpCenterConfig(null);
    }
    if (!extraSettings.ocrVisionStatus) {
      const envGroqOrXai = process.env.XAI_API_KEY || process.env.GROK_API_KEY || process.env.GROQ_API_KEY || '';
      extraSettings.ocrVisionStatus = {
        enabled: true,
        autoVerifyAmountOnCheckout: true,
        hasGeminiKey: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY),
        geminiMasked: process.env.GEMINI_API_KEY ? 'ENV (.env)' : '',
        hasGroqKey: Boolean(envGroqOrXai),
        groqProvider: envGroqOrXai
          ? process.env.XAI_API_KEY || process.env.GROK_API_KEY
            ? 'XAI_GROK'
            : 'GROQ_CLOUD'
          : null,
        groqMasked: envGroqOrXai ? 'ENV (.env)' : '',
        hasOcrSpaceKey: Boolean(process.env.OCR_SPACE_API_KEY),
        ocrSpaceMasked: process.env.OCR_SPACE_API_KEY ? 'ENV (.env)' : '',
        builtInTesseractActive: true,
        updatedAt: null,
      };
    }

    return NextResponse.json(
      {
        success: true,
        settings: {
          ...memorySettingsCache,
          ...extraSettings,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.warn('Error reading system settings from DB, using cache fallback:', error);
    return NextResponse.json(
      {
        success: true,
        settings: memorySettingsCache,
        fallback: true,
      },
      { headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  const isSuperAdmin = session.role === 'SUPER_ADMIN';
  const isStaff = isSuperAdmin || session.role === 'AGENT';
  const isPartner = session.role === 'LISTER' || session.role === 'DRIVER' || session.role === 'PROVIDER';
  const clientIp = getClientIp(req);

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }
    if (body.paymentMethods !== undefined && !isManualPaymentMethodsInput(body.paymentMethods)) {
      return jsonError('Only manual receiving account details can be saved here. Gateway credentials must not be submitted.', 400);
    }

    const nowIso = new Date().toISOString();
    const sql = getNeonSqlClient();

    if (!isStaff && !isPartner) {
      return jsonError('Forbidden: Customers cannot modify platform or partner settings.', 403);
    }

    const requiresSuperAdmin =
      typeof body.whatsappVerificationEnabled === 'boolean' ||
      body.partnerCityPolicy !== undefined ||
      body.moduleSwitches !== undefined ||
      body.platformPolicies !== undefined ||
      body.promoAnnouncement !== undefined ||
      body.docMasterAsk !== undefined ||
      body.subscriptionFollowupEnabled !== undefined ||
      body.adminContactEmail !== undefined ||
      body.categoryPromoPolicies !== undefined ||
      body.listingModerationPolicy !== undefined ||
      body.paymentMethods !== undefined ||
      body.countryRules !== undefined ||
      body.siteBranding !== undefined ||
      body.freeTrialPolicy !== undefined ||
      body.featuredAddonPolicy !== undefined ||
      body.ocrVisionConfig !== undefined ||
      body.helpCenterConfig !== undefined ||
      body.key === 'free_trial_policy' ||
      body.key === 'featured_addon_policy' ||
      body.key === 'help_center_config';

    if (requiresSuperAdmin && !isSuperAdmin) {
      return jsonError('Forbidden: Only Super Admin can modify platform system settings.', 403);
    }

    const hasPartnerCityAction =
      typeof body.addPartnerCustomCity === 'string' && body.addPartnerCustomCity.trim().length > 0;

    if (!requiresSuperAdmin && !hasPartnerCityAction) {
      return jsonError('No valid setting keys provided.', 400);
    }

    let didMutate = false;

    if (typeof body.whatsappVerificationEnabled === 'boolean') {
      didMutate = true;
      const enabled = Boolean(body.whatsappVerificationEnabled);
      memorySettingsCache.whatsappVerificationEnabled = enabled;
      memorySettingsCache.updatedAt = nowIso;

      const jsonPayload = JSON.stringify({
        enabled,
        updatedAt: nowIso,
        updatedBy: session.id,
      });

      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('whatsapp_verification', ${jsonPayload}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value, updated_at = NOW();
      `;

      logAuditEvent({
        actorId: session.id,
        actorRole: session.role,
        actionType: 'UPDATE_SYSTEM_SETTINGS',
        targetResource: 'system_settings/whatsapp_verification',
        ipAddress: clientIp,
        userAgent: req.headers.get('user-agent') || null,
        stateDelta: { whatsappVerificationEnabled: enabled },
      }).catch(() => {});
    }

    if (body.partnerCityPolicy && typeof body.partnerCityPolicy === 'object') {
      didMutate = true;
      const p = body.partnerCityPolicy;
      const activeCountry = String(p.activeCountry || 'PK').trim().toUpperCase();
      if (!COUNTRY_CODE_REGEX.test(activeCountry)) {
        return jsonError('activeCountry must be a 2-letter ISO code.', 400);
      }

      const rawCities: unknown[] = Array.isArray(p.allowedPartnerCities)
        ? p.allowedPartnerCities
        : DEFAULT_PARTNER_CITY_POLICY.allowedPartnerCities;

      if (rawCities.length > 150) {
        return jsonError('allowedPartnerCities cannot exceed 150 cities.', 400);
      }

      const cleanedCities = rawCities
        .map((c) => sanitizePlainText(c, 50))
        .filter((c) => CITY_NAME_REGEX.test(c));

      const cleanPolicy: PartnerCityPolicy = {
        activeCountry,
        partnerCityMode: p.partnerCityMode === 'SELECTED' ? 'SELECTED' : 'ALL',
        allowedPartnerCities: cleanedCities.length > 0 ? cleanedCities : DEFAULT_PARTNER_CITY_POLICY.allowedPartnerCities,
        allowCustomCity: Boolean(p.allowCustomCity),
        updatedAt: nowIso,
      };
      memorySettingsCache.partnerCityPolicy = cleanPolicy;
      memorySettingsCache.updatedAt = nowIso;

      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('partner_city_policy', ${JSON.stringify(cleanPolicy)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value, updated_at = NOW();
      `;

      logAuditEvent({
        actorId: session.id,
        actorRole: session.role,
        actionType: 'UPDATE_PARTNER_CITY_POLICY',
        targetResource: 'system_settings/partner_city_policy',
        ipAddress: clientIp,
        userAgent: req.headers.get('user-agent') || null,
        stateDelta: cleanPolicy as unknown as Record<string, unknown>,
      }).catch(() => {});
    }

    if (body.moduleSwitches && typeof body.moduleSwitches === 'object') {
      didMutate = true;
      const cleanSwitches: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(body.moduleSwitches)) {
        const key = sanitizePlainText(k, 40);
        if (key) cleanSwitches[key] = Boolean(v);
      }
      memorySettingsCache.moduleSwitches = cleanSwitches;
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('module_switches', ${JSON.stringify(cleanSwitches)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    if (body.platformPolicies && typeof body.platformPolicies === 'object') {
      didMutate = true;
      memorySettingsCache.platformPolicies = body.platformPolicies;
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('platform_policies', ${JSON.stringify(body.platformPolicies)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    if (body.promoAnnouncement && typeof body.promoAnnouncement === 'object') {
      didMutate = true;
      memorySettingsCache.promoAnnouncement = body.promoAnnouncement;
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('promo_announcement', ${JSON.stringify(body.promoAnnouncement)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    if (body.countryRules !== undefined) {
      const countryRules = cleanCountryRules(body.countryRules);
      if (!countryRules) {
        return jsonError('Invalid countryRules payload.', 400);
      }
      didMutate = true;
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('country_rules', ${JSON.stringify(countryRules)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    if (body.docMasterAsk && typeof body.docMasterAsk === 'object') {
      didMutate = true;
      memorySettingsCache.docMasterAsk = body.docMasterAsk;
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('doc_master_ask', ${JSON.stringify(body.docMasterAsk)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    if (typeof body.subscriptionFollowupEnabled === 'boolean') {
      didMutate = true;
      const enabled = Boolean(body.subscriptionFollowupEnabled);
      memorySettingsCache.subscriptionFollowupEnabled = enabled;
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('subscription_followup_enabled', ${JSON.stringify({ enabled, updatedAt: nowIso })}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    if (typeof body.adminContactEmail === 'string' && body.adminContactEmail.trim()) {
      didMutate = true;
      const cleanEmail = body.adminContactEmail.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        return jsonError('Invalid adminContactEmail format.', 400);
      }
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('admin_contact_email', ${JSON.stringify({ email: cleanEmail, updatedAt: nowIso })}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    if (body.categoryPromoPolicies !== undefined) {
      didMutate = true;
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('category_promo_policies', ${JSON.stringify(body.categoryPromoPolicies)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    if (body.paymentMethods !== undefined) {
      didMutate = true;
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('payment_methods', ${JSON.stringify(publicPaymentMethods(body.paymentMethods))}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET
          value = COALESCE(system_settings.value, '{}'::jsonb) || EXCLUDED.value,
          updated_at = NOW();
      `;
    }

    if (body.siteBranding && typeof body.siteBranding === 'object') {
      didMutate = true;
      const b = body.siteBranding as Record<string, unknown>;
      const cleanLogoUrl = (val: unknown) => {
        if (typeof val !== 'string') return '';
        const trimmed = val.trim();
        if (!trimmed) return '';
        if (trimmed.startsWith('data:image/') || trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
          return trimmed.slice(0, 1_500_000);
        }
        return '';
      };
      const rawHex = typeof b.primaryColorHex === 'string' ? b.primaryColorHex.trim() : '';
      const cleanBranding = {
        portalName: sanitizePlainText(b.portalName || 'GoRido', 60) || 'GoRido',
        primaryColorHex: /^#[0-9A-Fa-f]{6}$/.test(rawHex) ? rawHex : '#0B6B4F',
        desktopLogoUrl: cleanLogoUrl(b.desktopLogoUrl),
        desktopDarkLogoUrl: cleanLogoUrl(b.desktopDarkLogoUrl),
        mobileLogoUrl: cleanLogoUrl(b.mobileLogoUrl),
        mobileDarkLogoUrl: cleanLogoUrl(b.mobileDarkLogoUrl),
        splashLogoUrl: cleanLogoUrl(b.splashLogoUrl),
        splashDarkLogoUrl: cleanLogoUrl(b.splashDarkLogoUrl),
        faviconUrl: cleanLogoUrl(b.faviconUrl),
        updatedAt: nowIso,
      };
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('site_branding', ${JSON.stringify(cleanBranding)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    if (body.listingModerationPolicy && typeof body.listingModerationPolicy === 'object') {
      didMutate = true;
      const m = body.listingModerationPolicy;
      const cleanModPolicy: ListingModerationPolicy = {
        autoApprovePaidSubscribers: Boolean(m.autoApprovePaidSubscribers),
        autoApproveDelayMinutes: Math.max(0, Math.min(1440, Number(m.autoApproveDelayMinutes || 0))),
        updatedAt: nowIso,
      };
      memorySettingsCache.listingModerationPolicy = cleanModPolicy;
      memorySettingsCache.updatedAt = nowIso;
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('listing_moderation_policy', ${JSON.stringify(cleanModPolicy)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    const rawFreeTrial = body.freeTrialPolicy ?? (body.key === 'free_trial_policy' ? body.value : undefined);
    if (rawFreeTrial && typeof rawFreeTrial === 'object') {
      didMutate = true;
      const ft = rawFreeTrial as Record<string, unknown>;
      const allowedModes = ['ALL_PARTNERS', 'AFTER_DAYS_UNSUBSCRIBED', 'SPECIFIC_PARTNERS', 'DISABLED'];
      const modeStr = String(ft.mode || 'ALL_PARTNERS').toUpperCase();
      const cleanFreeTrial = {
        enabled: Boolean(ft.enabled),
        mode: allowedModes.includes(modeStr) ? modeStr : 'ALL_PARTNERS',
        afterDays: Math.max(1, Math.min(90, Number(ft.afterDays || 3))),
        allowedUserIds: Array.isArray(ft.allowedUserIds)
          ? ft.allowedUserIds.map((u) => sanitizePlainText(u, 60)).filter(Boolean).slice(0, 500)
          : [],
        updatedAt: nowIso,
      };
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('free_trial_policy', ${JSON.stringify(cleanFreeTrial)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    const rawAddonPolicy = body.featuredAddonPolicy ?? (body.key === 'featured_addon_policy' ? body.value : undefined);
    if (rawAddonPolicy && typeof rawAddonPolicy === 'object') {
      didMutate = true;
      const normalized = normalizeFeaturedAddonPolicy(rawAddonPolicy);
      const cleanAddonPolicy = {
        ...normalized,
        updatedAt: nowIso,
      };
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('featured_addon_policy', ${JSON.stringify(cleanAddonPolicy)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    const rawHelpConfig = body.helpCenterConfig ?? (body.key === 'help_center_config' ? body.value : undefined);
    if (rawHelpConfig && typeof rawHelpConfig === 'object') {
      didMutate = true;
      const cleanHelpConfig = {
        ...normalizeHelpCenterConfig(rawHelpConfig),
        updatedAt: nowIso,
      };
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('help_center_config', ${JSON.stringify(cleanHelpConfig)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;
    }

    if (body.ocrVisionConfig && typeof body.ocrVisionConfig === 'object') {
      if (!isSuperAdmin) {
        return jsonError('Forbidden: Only Super Admin can configure OCR Vision API keys.', 403);
      }
      didMutate = true;
      const existingRows = await sql`
        SELECT value FROM system_settings WHERE key = 'ocr_vision_config' LIMIT 1;
      `.catch(() => []);
      const prev = (existingRows[0]?.value && typeof existingRows[0].value === 'object'
        ? existingRows[0].value
        : {}) as Record<string, any>;
      const incoming = body.ocrVisionConfig as Record<string, unknown>;

      const resolveKeyField = (incomingVal: unknown, prevVal: unknown) => {
        if (incomingVal === null || incomingVal === '__CLEAR__') return '';
        if (typeof incomingVal === 'string') return sanitizePlainText(incomingVal, 240).trim();
        return typeof prevVal === 'string' ? prevVal : '';
      };

      const rawIncomingGroq =
        incoming.groqApiKey !== undefined ? incoming.groqApiKey : incoming.xaiApiKey;

      const nextCfg = {
        enabled:
          typeof incoming.enabled === 'boolean'
            ? incoming.enabled
            : prev.enabled !== false,
        autoVerifyAmountOnCheckout:
          typeof incoming.autoVerifyAmountOnCheckout === 'boolean'
            ? incoming.autoVerifyAmountOnCheckout
            : prev.autoVerifyAmountOnCheckout !== false,
        geminiApiKey: resolveKeyField(incoming.geminiApiKey, prev.geminiApiKey),
        groqApiKey: resolveKeyField(rawIncomingGroq, prev.groqApiKey),
        xaiApiKey:
          incoming.xaiApiKey !== undefined
            ? resolveKeyField(incoming.xaiApiKey, prev.xaiApiKey)
            : typeof prev.xaiApiKey === 'string'
            ? prev.xaiApiKey
            : '',
        ocrSpaceApiKey: resolveKeyField(incoming.ocrSpaceApiKey, prev.ocrSpaceApiKey),
        updatedAt: nowIso,
        updatedBy: session.id,
      };

      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('ocr_vision_config', ${JSON.stringify(nextCfg)}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
      `;

      logAuditEvent({
        actorId: session.id,
        actorRole: session.role,
        actionType: 'UPDATE_OCR_VISION_CONFIG',
        targetResource: 'system_settings/ocr_vision_config',
        ipAddress: clientIp,
        userAgent: req.headers.get('user-agent') || null,
        stateDelta: {
          enabled: nextCfg.enabled,
          autoVerifyAmountOnCheckout: nextCfg.autoVerifyAmountOnCheckout,
          hasGeminiKey: Boolean(nextCfg.geminiApiKey),
          hasGroqKey: Boolean(nextCfg.groqApiKey || nextCfg.xaiApiKey),
          hasOcrSpaceKey: Boolean(nextCfg.ocrSpaceApiKey),
        },
      }).catch(() => {});
    }

    if (typeof body.addPartnerCustomCity === 'string' && body.addPartnerCustomCity.trim()) {
      didMutate = true;
      if (!isStaff && !isPartner) {
        return jsonError('Forbidden: Only verified partners or staff can add a city.', 403);
      }
      const rawCity = sanitizePlainText(body.addPartnerCustomCity, 50);
      if (!CITY_NAME_REGEX.test(rawCity)) {
        return jsonError('Invalid city name. Only letters, spaces, and hyphens (2-50 chars) are allowed.', 400);
      }
      const formattedCity = rawCity.charAt(0).toUpperCase() + rawCity.slice(1);
      if (!isSuperAdmin && !memorySettingsCache.partnerCityPolicy.allowCustomCity) {
        return jsonError('Custom city addition is currently disabled.', 403);
      }
      const current = memorySettingsCache.partnerCityPolicy;
      if (!current.allowedPartnerCities.some((c) => c.toLowerCase() === formattedCity.toLowerCase())) {
        const updatedPolicy: PartnerCityPolicy = {
          ...current,
          allowedPartnerCities: [...current.allowedPartnerCities, formattedCity],
          updatedAt: nowIso,
        };
        memorySettingsCache.partnerCityPolicy = updatedPolicy;
        await sql`
          INSERT INTO system_settings (key, value, updated_at)
          VALUES ('partner_city_policy', ${JSON.stringify(updatedPolicy)}::jsonb, NOW())
          ON CONFLICT (key) DO UPDATE
          SET value = EXCLUDED.value, updated_at = NOW();
        `;
      }
    }

    if (!didMutate) {
      return jsonError('No valid setting values provided.', 400);
    }

    return NextResponse.json(
      {
        success: true,
        message: 'System settings saved to Neon PostgreSQL.',
        settings: memorySettingsCache,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to update system settings.');
  }
}
