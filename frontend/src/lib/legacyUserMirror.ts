import { getNeonSqlClient } from '@/lib/db';

const UNUSABLE_PASSWORD_HASH = '!';

export interface MirroredUser {
  id: string;
  phone: string;
  name: string;
  role: string;
  email?: string | null;
  businessName?: string | null;
  passwordHash?: string | null;
  phoneVerified?: boolean;
  providerSubtype?: string | null;
  city?: string | null;
}

export async function ensureLegacyUserRow(user: MirroredUser): Promise<void> {
  const sql = getNeonSqlClient();
  const pwHash = user.passwordHash || UNUSABLE_PASSWORD_HASH;
  await sql`
    INSERT INTO users (
      id, phone, email, password_hash, full_name, business_name,
      role, provider_subtype, city, country_code, phone_verified
    )
    VALUES (
      ${user.id}::uuid,
      ${user.phone},
      ${user.email || null},
      ${pwHash},
      ${user.name || user.phone},
      ${user.businessName || null},
      ${user.role}::user_role_enum,
      ${user.providerSubtype || null}::provider_subtype_enum,
      ${user.city || 'Karachi'},
      'PK',
      ${Boolean(user.phoneVerified)}
    )
    ON CONFLICT (id) DO UPDATE SET
      email = COALESCE(users.email, EXCLUDED.email),
      business_name = COALESCE(users.business_name, EXCLUDED.business_name),
      password_hash = CASE
        WHEN users.password_hash = '!' AND EXCLUDED.password_hash <> '!' THEN EXCLUDED.password_hash
        ELSE users.password_hash
      END,
      phone_verified = users.phone_verified OR EXCLUDED.phone_verified;
  `;
}
