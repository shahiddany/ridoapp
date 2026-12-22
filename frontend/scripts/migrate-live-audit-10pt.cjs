const fs = require('fs');
const path = require('path');
const { neon } = require('@neondatabase/serverless');

function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  const envLocalPath = path.join(__dirname, '..', '.env.local');
  for (const p of [envLocalPath, envPath]) {
    if (fs.existsSync(p)) {
      const content = fs.readFileSync(p, 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx === -1) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = val;
      }
    }
  }
}

async function main() {
  loadEnv();
  const dbUrl = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
  if (!dbUrl) {
    throw new Error('DATABASE_URL not found');
  }
  const sql = neon(dbUrl);

  console.log('1. Dropping notifications_user_id_fkey so platform_staff Agents receive notifications cleanly...');
  await sql`ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_user_id_fkey`;

  console.log('2. Adding Account Holder Agent & Lead tracking columns to users...');
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS assigned_agent_id TEXT`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS assigned_agent_name TEXT`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS account_holder_agent_id TEXT`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS account_holder_agent_name TEXT`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS account_holder_since TIMESTAMPTZ`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS account_holder_until TIMESTAMPTZ`;

  console.log('3. Adding Commission & Targets columns to platform_staff...');
  await sql`ALTER TABLE platform_staff ADD COLUMN IF NOT EXISTS commission_rate_percent NUMERIC(5,2) DEFAULT 10.00`;
  await sql`ALTER TABLE platform_staff ADD COLUMN IF NOT EXISTS monthly_target_count INTEGER DEFAULT 10`;
  await sql`ALTER TABLE platform_staff ADD COLUMN IF NOT EXISTS monthly_target_pkr NUMERIC(12,2) DEFAULT 50000`;

  console.log('4. Ensuring partner_upsell_leads table & columns exist...');
  await sql`
    CREATE TABLE IF NOT EXISTS partner_upsell_leads (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_user_id UUID NOT NULL UNIQUE,
      lead_source_type TEXT DEFAULT 'UNSUBSCRIBED',
      status TEXT NOT NULL DEFAULT 'UNSUBSCRIBED',
      assigned_agent_id TEXT,
      assigned_agent_name TEXT,
      claimed_by_agent BOOLEAN DEFAULT FALSE,
      claimed_at TIMESTAMPTZ,
      notes TEXT,
      last_contacted_at TIMESTAMPTZ,
      converted_at TIMESTAMPTZ,
      converted_by_agent_id TEXT,
      converted_by_agent_name TEXT,
      converted_plan_id TEXT,
      converted_amount_pkr NUMERIC(12,2) DEFAULT 0,
      commission_rate_percent NUMERIC(5,2) DEFAULT 10.00,
      commission_amount_pkr NUMERIC(12,2) DEFAULT 0,
      account_holder_until TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE partner_upsell_leads ADD COLUMN IF NOT EXISTS lead_source_type TEXT DEFAULT 'UNSUBSCRIBED'`;
  await sql`ALTER TABLE partner_upsell_leads ADD COLUMN IF NOT EXISTS claimed_by_agent BOOLEAN DEFAULT FALSE`;
  await sql`ALTER TABLE partner_upsell_leads ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ`;
  await sql`ALTER TABLE partner_upsell_leads ADD COLUMN IF NOT EXISTS converted_by_agent_name TEXT`;
  await sql`ALTER TABLE partner_upsell_leads ADD COLUMN IF NOT EXISTS commission_rate_percent NUMERIC(5,2) DEFAULT 10.00`;
  await sql`ALTER TABLE partner_upsell_leads ADD COLUMN IF NOT EXISTS commission_amount_pkr NUMERIC(12,2) DEFAULT 0`;
  await sql`ALTER TABLE partner_upsell_leads ADD COLUMN IF NOT EXISTS account_holder_until TIMESTAMPTZ`;

  console.log('5. Adding vehicle_listings service_scope & listing_specs...');
  await sql`ALTER TABLE vehicle_listings ADD COLUMN IF NOT EXISTS service_scope TEXT`;
  await sql`ALTER TABLE vehicle_listings ADD COLUMN IF NOT EXISTS listing_specs JSONB DEFAULT '{}'::jsonb`;

  console.log('6. Adding intercity_trips route detail columns...');
  await sql`ALTER TABLE intercity_trips ADD COLUMN IF NOT EXISTS pickup_point TEXT`;
  await sql`ALTER TABLE intercity_trips ADD COLUMN IF NOT EXISTS drop_point TEXT`;
  await sql`ALTER TABLE intercity_trips ADD COLUMN IF NOT EXISTS schedule_label TEXT`;
  await sql`ALTER TABLE intercity_trips ADD COLUMN IF NOT EXISTS baggage_allowance TEXT`;

  console.log('7. Adding shuttle_routes flexible time label & operating columns...');
  await sql`ALTER TABLE shuttle_routes ADD COLUMN IF NOT EXISTS morning_time_label TEXT`;
  await sql`ALTER TABLE shuttle_routes ADD COLUMN IF NOT EXISTS evening_time_label TEXT`;
  await sql`ALTER TABLE shuttle_routes ADD COLUMN IF NOT EXISTS assigned_driver_name TEXT`;
  await sql`ALTER TABLE shuttle_routes ADD COLUMN IF NOT EXISTS operating_days TEXT DEFAULT 'Mon - Sat'`;

  console.log('8. Adding mover_listings commercial & tier columns...');
  await sql`ALTER TABLE mover_listings ADD COLUMN IF NOT EXISTS service_scope TEXT DEFAULT 'HOME_AND_COMMERCIAL'`;
  await sql`ALTER TABLE mover_listings ADD COLUMN IF NOT EXISTS vehicle_size_tier TEXT`;

  console.log('9. Adding bookings driver_response_note & partner hire metadata support...');
  await sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb`;
  await sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS driver_response_note TEXT`;

  console.log('10. Ensuring user_subscriptions expiry_reminder_sent_at exists...');
  await sql`ALTER TABLE user_subscriptions ADD COLUMN IF NOT EXISTS expiry_reminder_sent_at TIMESTAMPTZ`;
  await sql`ALTER TABLE user_subscriptions ADD COLUMN IF NOT EXISTS expiry_notified_at TIMESTAMPTZ`;

  const check = await sql`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND (
        (table_name = 'users' AND column_name IN ('account_holder_agent_id', 'account_holder_until'))
        OR (table_name = 'partner_upsell_leads' AND column_name IN ('commission_amount_pkr', 'claimed_by_agent', 'lead_source_type'))
        OR (table_name = 'vehicle_listings' AND column_name = 'service_scope')
        OR (table_name = 'intercity_trips' AND column_name = 'pickup_point')
        OR (table_name = 'shuttle_routes' AND column_name = 'morning_time_label')
        OR (table_name = 'mover_listings' AND column_name = 'vehicle_size_tier')
        OR (table_name = 'bookings' AND column_name = 'driver_response_note')
      )
    ORDER BY table_name, column_name
  `;
  console.log('Verified migrated columns:', JSON.stringify(check, null, 2));
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
