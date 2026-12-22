import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { hashPasswordV2 } from '../src/lib/passwordServer';

const mocks = vi.hoisted(() => ({
  sql: vi.fn(),
  postBackendJson: vi.fn(),
  logAuditEvent: vi.fn(),
  ensureLegacyUserRow: vi.fn(async () => undefined),
}));

vi.mock('@/lib/legacyUserMirror', () => ({ ensureLegacyUserRow: mocks.ensureLegacyUserRow }));

vi.mock('@/lib/db', () => ({ getNeonSqlClient: () => mocks.sql }));
vi.mock('@/lib/backendApi', () => ({
  BackendApiError: class BackendApiError extends Error {
    constructor(message: string, readonly status: number) {
      super(message);
    }
  },
  postBackendJson: mocks.postBackendJson,
}));
vi.mock('@/lib/auditLogServer', () => ({ logAuditEvent: mocks.logAuditEvent }));

import { POST as register } from '../src/app/api/auth/register/route';
import { POST as login } from '../src/app/api/auth/login/route';
import { GET as me } from '../src/app/api/auth/me/route';

const prismaId = 'c65ab936-5e23-4fd8-86f3-38a3ad6cc001';
const legacyId = 'c65ab936-5e23-4fd8-86f3-38a3ad6cc002';
const phone = '923001234567';
const email = 'identity@example.test';
const newPassword = 'NewPassword123!';
const oldPassword = 'OldPassword123!';
const oldHash = hashPasswordV2(oldPassword);

function post(path: string, body: object) {
  return new NextRequest(`http://localhost:3000${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function registerCustomer() {
  return register(post('/api/auth/register', {
    name: 'Example User', phone, email, password: newPassword,
    role: 'CUSTOMER', city: 'Lahore',
  }));
}

describe('Neon direct registration & identity collision protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sql.mockReset();
    mocks.logAuditEvent.mockResolvedValue(undefined);
  });

  it('creates a Neon users row directly with V2 PBKDF2 password hash and issues a matching session', async () => {
    mocks.sql
      .mockResolvedValueOnce([]) // system_settings
      .mockResolvedValueOnce([]) // otp_verifications
      .mockResolvedValueOnce([]) // existing users collision check
      .mockResolvedValueOnce([{ id: prismaId, phone, email, phone_verified: false }]) // INSERT INTO users RETURNING
      .mockResolvedValueOnce([{ has_users: true, has_staff: true }]) // /api/auth/me table check
      .mockResolvedValueOnce([
        {
          id: prismaId,
          phone,
          email,
          full_name: 'Example User',
          role: 'CUSTOMER',
          city: 'Lahore',
          is_blocked: false,
          is_deactivated: false,
          deleted_at: null,
        },
      ]);

    const response = await registerCustomer();
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.user.id).toBe(prismaId);
    expect(mocks.postBackendJson).not.toHaveBeenCalled();

    const restored = await me(
      new NextRequest('http://localhost:3000/api/auth/me', {
        headers: { cookie: response.headers.get('set-cookie')! },
      })
    );
    expect(restored.status).toBe(200);
    expect((await restored.json()).user.id).toBe(prismaId);
  });

  it.each(['phone', 'email'] as const)(
    'rejects a registration colliding with an existing Neon user by %s with 409 Conflict and preserves original login',
    async (identifierType) => {
      const legacyUser = {
        id: legacyId,
        phone,
        email,
        password_hash: oldHash,
        full_name: 'Legacy User',
        role: 'LISTER',
        is_blocked: false,
        is_deactivated: false,
        deleted_at: null,
      };
      mocks.sql
        .mockResolvedValueOnce([]) // system_settings
        .mockResolvedValueOnce([]) // otp_verifications
        .mockResolvedValueOnce([{ id: legacyId }]) // existing user found -> 409
        .mockResolvedValueOnce([{ has_users: true, has_staff: true }]) // login(newPassword)
        .mockResolvedValueOnce([legacyUser])
        .mockResolvedValueOnce([{ has_users: true, has_staff: true }]) // login(oldPassword)
        .mockResolvedValueOnce([legacyUser]);

      const response = await registerCustomer();
      expect(response.status).toBe(409);

      const identifier = identifierType === 'phone' ? phone : email;
      const denied = await login(post('/api/auth/login', { identifier, password: newPassword }));
      expect(denied.status).toBe(401);

      const original = await login(post('/api/auth/login', { identifier, password: oldPassword }));
      expect(original.status).toBe(200);
      expect((await original.json()).user).toMatchObject({ id: legacyId, role: 'LISTER' });
    }
  );

  it('rejects a registration colliding with platform_staff or users and keeps authenticating the original staff identity', async () => {
    const staff = {
      id: legacyId,
      phone,
      email,
      password_hash: oldHash,
      full_name: 'Staff User',
      role: 'SUPER_ADMIN',
      is_active: true,
    };
    mocks.sql
      .mockResolvedValueOnce([]) // system_settings
      .mockResolvedValueOnce([]) // otp_verifications
      .mockResolvedValueOnce([{ id: legacyId }]) // existing collision -> 409
      .mockResolvedValueOnce([{ has_users: true, has_staff: true }]) // login(newPassword)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([staff])
      .mockResolvedValueOnce([{ has_users: true, has_staff: true }]) // login(oldPassword)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([staff]);

    const response = await registerCustomer();
    expect(response.status).toBe(409);

    const denied = await login(post('/api/auth/login', { identifier: email, password: newPassword }));
    expect(denied.status).toBe(401);

    const original = await login(post('/api/auth/login', { identifier: email, password: oldPassword }));
    expect(original.status).toBe(200);
    expect((await original.json()).user).toMatchObject({ id: legacyId, role: 'SUPER_ADMIN' });
  });

  it('restores the newly registered Neon user profile cleanly via /api/auth/me', async () => {
    mocks.sql
      .mockResolvedValueOnce([]) // system_settings
      .mockResolvedValueOnce([]) // otp_verifications
      .mockResolvedValueOnce([]) // existing check
      .mockResolvedValueOnce([{ id: prismaId, phone, email, phone_verified: true }]) // INSERT
      .mockResolvedValueOnce([{ has_users: true, has_staff: true }]) // /api/auth/me
      .mockResolvedValueOnce([
        {
          id: prismaId,
          phone,
          email,
          full_name: 'Example User',
          role: 'CUSTOMER',
          is_blocked: false,
          is_deactivated: false,
          deleted_at: null,
        },
      ]);

    const response = await registerCustomer();
    expect(response.status).toBe(201);
    const restored = await me(
      new NextRequest('http://localhost:3000/api/auth/me', {
        headers: { cookie: response.headers.get('set-cookie')! },
      })
    );
    expect(restored.status).toBe(200);
    expect((await restored.json()).user).toMatchObject({
      id: prismaId,
      email,
      name: 'Example User',
    });
  });
});
