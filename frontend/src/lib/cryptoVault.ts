/**
 * GoRido Enterprise Cryptographic Vault
 *
 * Provides production-grade security primitives:
 * 1. Salted PBKDF2 Password Hashing (pure per-user 16-byte CSPRNG salt, SHA-256).
 * 2. Cryptographic Client UI-Cache Session Sealing (HMAC-SHA256 signature verification).
 * 3. Cryptographic Secure Random OTP generation (CSPRNG / crypto.randomInt).
 * 4. Timing-safe string comparison to prevent side-channel timing attacks.
 * 5. XSS input sanitization.
 */

const globalForVault = globalThis as unknown as {
  __safarpkVaultRuntimeKey?: string;
};

function getRuntimeIntegrityKey(): string {
  if (typeof process !== 'undefined' && process.env) {
    const serverKey =
      process.env.SESSION_SECRET ||
      process.env.KMS_ENCRYPTION_KEY ||
      process.env.JWT_SECRET;
    if (serverKey && serverKey.trim().length >= 16) {
      return serverKey.trim();
    }
  }
  if (!globalForVault.__safarpkVaultRuntimeKey) {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const storedKey = window.localStorage.getItem('safarpk_vault_key_v1');
        if (storedKey && storedKey.length >= 32) {
          globalForVault.__safarpkVaultRuntimeKey = storedKey;
        } else {
          const freshKey = generateSecureRandomHex(32);
          window.localStorage.setItem('safarpk_vault_key_v1', freshKey);
          globalForVault.__safarpkVaultRuntimeKey = freshKey;
        }
      } catch {
        globalForVault.__safarpkVaultRuntimeKey = generateSecureRandomHex(32);
      }
    } else {
      globalForVault.__safarpkVaultRuntimeKey = generateSecureRandomHex(32);
    }
  }
  return globalForVault.__safarpkVaultRuntimeKey;
}

/**
 * Pure TypeScript synchronous SHA-256 (FIPS 180-4) for browser environments
 * where Node `crypto` is unavailable and synchronous HMAC/PBKDF2 is required.
 */
function sha256BytesSync(input: Uint8Array): Uint8Array {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = input.length * 8;
  const padLen = ((input.length + 9 + 63) >> 6) << 6;
  const padded = new Uint8Array(padLen);
  padded.set(input);
  padded[input.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) {
    outView.setUint32(i * 4, H[i], false);
  }
  return out;
}

function hmacSha256BytesSync(keyBytes: Uint8Array, msgBytes: Uint8Array): Uint8Array {
  const blockSize = 64;
  let key = keyBytes.length > blockSize ? sha256BytesSync(keyBytes) : keyBytes;
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(key);

  const oKeyPad = new Uint8Array(blockSize);
  const iKeyPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    oKeyPad[i] = paddedKey[i] ^ 0x5c;
    iKeyPad[i] = paddedKey[i] ^ 0x36;
  }

  const innerInput = new Uint8Array(blockSize + msgBytes.length);
  innerInput.set(iKeyPad);
  innerInput.set(msgBytes, blockSize);
  const innerHash = sha256BytesSync(innerInput);

  const outerInput = new Uint8Array(blockSize + 32);
  outerInput.set(oKeyPad);
  outerInput.set(innerHash, blockSize);
  return sha256BytesSync(outerInput);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hmacSha256HexSync(keyStr: string, dataStr: string): string {
  if (typeof process !== 'undefined' && process.versions?.node) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeCrypto = require('crypto');
    return nodeCrypto.createHmac('sha256', keyStr).update(dataStr).digest('hex');
  }
  const enc = new TextEncoder();
  return bytesToHex(hmacSha256BytesSync(enc.encode(keyStr), enc.encode(dataStr)));
}

/**
 * Timing-safe string comparison to prevent timing attacks
 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Generate cryptographically secure random hex string (fail-closed, never uses Math.random)
 */
export function generateSecureRandomHex(bytesCount = 16): string {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(bytesCount);
    globalThis.crypto.getRandomValues(bytes);
    return bytesToHex(bytes);
  }

  if (typeof process !== 'undefined' && process.versions?.node) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeCrypto = require('crypto');
    return nodeCrypto.randomBytes(bytesCount).toString('hex');
  }

  throw new Error('Cryptographically secure random generator is unavailable in this environment.');
}

/**
 * SHA-256 Digest using Web Crypto API or Node crypto (fail-closed)
 */
export async function sha256Hex(message: string): Promise<string> {
  const enc = new TextEncoder();
  const data = enc.encode(message);

  if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(hashBuffer));
  }

  if (typeof process !== 'undefined' && process.versions?.node) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeCrypto = require('crypto');
    return nodeCrypto.createHash('sha256').update(message).digest('hex');
  }

  throw new Error('SHA-256 cryptographic digest is unavailable in this environment.');
}

/**
 * @deprecated Non-cryptographic checksum kept only for backwards compatibility on non-security UI caches.
 * Never use for authentication, session sealing, or password verification.
 */
export function fastHash(input: string): string {
  let hash1 = 5381;
  let hash2 = 52711;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash1 = (hash1 * 33) ^ char;
    hash2 = (hash2 * 33) ^ char;
  }
  const part1 = (hash1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (hash2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`;
}

/**
 * PBKDF2 Salted Password Hash Formatter (pure per-user salt, no static secret):
 * Format: pbkdf2_sha256$<iterations>$<salt>$<hash>
 */
export async function hashPassword(
  plainPassword: string,
  providedSalt?: string,
  iterations = 100000
): Promise<string> {
  if (!plainPassword || typeof plainPassword !== 'string') {
    throw new Error('Password must be a non-empty string.');
  }
  const salt = providedSalt || generateSecureRandomHex(16);

  if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
    const enc = new TextEncoder();
    const keyMaterial = await globalThis.crypto.subtle.importKey(
      'raw',
      enc.encode(plainPassword),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );

    const derivedBits = await globalThis.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(salt),
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );

    const hashHex = bytesToHex(new Uint8Array(derivedBits));
    return `pbkdf2_sha256$${iterations}$${salt}$${hashHex}`;
  }

  if (typeof process !== 'undefined' && process.versions?.node) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeCrypto = require('crypto');
    const derived = nodeCrypto.pbkdf2Sync(plainPassword, salt, iterations, 32, 'sha256');
    return `pbkdf2_sha256$${iterations}$${salt}$${derived.toString('hex')}`;
  }

  throw new Error('PBKDF2 cryptographic hashing is unavailable.');
}

/**
 * Synchronous salted PBKDF2-SHA256 helper for client-side cache compatibility.
 */
export function hashPasswordSync(plainPassword: string, providedSalt?: string): string {
  if (!plainPassword || typeof plainPassword !== 'string') {
    throw new Error('Password must be a non-empty string.');
  }
  const salt = providedSalt || generateSecureRandomHex(16);

  if (typeof process !== 'undefined' && process.versions?.node) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeCrypto = require('crypto');
    const iterations = 100000;
    const derived = nodeCrypto.pbkdf2Sync(plainPassword, salt, iterations, 32, 'sha256');
    return `pbkdf2_sha256$${iterations}$${salt}$${derived.toString('hex')}`;
  }

  // Synchronous PBKDF2-HMAC-SHA256 in browser (10,000 iterations for responsive UI)
  const iterations = 10000;
  const enc = new TextEncoder();
  const pwBytes = enc.encode(plainPassword);
  const saltBytes = enc.encode(salt);
  const block1 = new Uint8Array(saltBytes.length + 4);
  block1.set(saltBytes);
  block1[saltBytes.length + 3] = 1;

  let u = hmacSha256BytesSync(pwBytes, block1);
  const t = new Uint8Array(u);
  for (let i = 1; i < iterations; i++) {
    u = hmacSha256BytesSync(pwBytes, u);
    for (let j = 0; j < 32; j++) {
      t[j] ^= u[j];
    }
  }
  return `pbkdf2_sha256$${iterations}$${salt}$${bytesToHex(t)}`;
}

export function verifyPasswordSync(plainPassword: string, storedHash: string): boolean {
  if (!plainPassword || !storedHash || typeof storedHash !== 'string') return false;
  if (!storedHash.startsWith('pbkdf2_sha256$') && !storedHash.startsWith('pbkdf2_sha256_v2$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 4) return false;
  const iterations = parseInt(parts[1], 10);
  const salt = parts[2];
  const expectedHash = parts[3];
  if (!Number.isFinite(iterations) || iterations < 1000 || !salt || !expectedHash) return false;

  if (typeof process !== 'undefined' && process.versions?.node) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeCrypto = require('crypto');
    const derived = nodeCrypto.pbkdf2Sync(plainPassword, salt, iterations, 32, 'sha256');
    return timingSafeEqual(derived.toString('hex'), expectedHash);
  }

  const enc = new TextEncoder();
  const pwBytes = enc.encode(plainPassword);
  const saltBytes = enc.encode(salt);
  const block1 = new Uint8Array(saltBytes.length + 4);
  block1.set(saltBytes);
  block1[saltBytes.length + 3] = 1;
  let u = hmacSha256BytesSync(pwBytes, block1);
  const t = new Uint8Array(u);
  for (let i = 1; i < iterations; i++) {
    u = hmacSha256BytesSync(pwBytes, u);
    for (let j = 0; j < 32; j++) {
      t[j] ^= u[j];
    }
  }
  return timingSafeEqual(bytesToHex(t), expectedHash);
}

/**
 * Verify password strictly against salted PBKDF2 hash (plaintext comparisons removed).
 */
export async function verifyPassword(plainPassword: string, storedHash: string): Promise<boolean> {
  if (!storedHash || !plainPassword || typeof storedHash !== 'string') return false;

  if (storedHash.startsWith('pbkdf2_sha256$') || storedHash.startsWith('pbkdf2_sha256_v2$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 4) return false;
    const iterations = parseInt(parts[1], 10);
    const salt = parts[2];
    const expectedHash = parts[3];
    if (!Number.isFinite(iterations) || iterations < 1000 || !salt || !expectedHash) {
      return false;
    }

    const recalculated = await hashPassword(plainPassword, salt, iterations);
    const recalculatedHash = recalculated.split('$')[3];
    return timingSafeEqual(recalculatedHash, expectedHash);
  }

  return false;
}

/**
 * Cryptographic Session Envelope Structure
 */
export interface SealedSession<T = any> {
  payload: T;
  signature: string;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
}

/**
 * @deprecated Client UI-cache integrity wrapper only — server routes MUST NEVER trust
 * sealUserSession/unsealUserSession and MUST verify `safarpk_session` HttpOnly cookies instead.
 */
export function sealUserSession<T extends { id: string; role: string }>(
  user: T,
  ttlHours = 24 * 7
): string {
  const now = Date.now();
  const expiresAt = now + ttlHours * 60 * 60 * 1000;
  const nonce = generateSecureRandomHex(8);

  const signingMaterial = `${user.id}:${user.role}:${expiresAt}:${nonce}`;
  const signature = hmacSha256HexSync(getRuntimeIntegrityKey(), signingMaterial);

  const envelope: SealedSession<T> = {
    payload: user,
    signature,
    issuedAt: now,
    expiresAt,
    nonce,
  };

  return JSON.stringify(envelope);
}

/**
 * @deprecated Client UI-cache integrity verification only — rejects unsigned JSON and tampered payloads.
 * Server routes MUST NEVER accept this as authentication.
 */
export function unsealUserSession<T extends { id: string; role: string }>(rawEnvelope: string): T | null {
  try {
    if (!rawEnvelope || typeof rawEnvelope !== 'string') return null;
    const parsed = JSON.parse(rawEnvelope);

    if (!parsed || !parsed.payload || !parsed.signature || !parsed.expiresAt || !parsed.nonce) {
      return null;
    }

    const { payload, signature, expiresAt, nonce } = parsed as SealedSession<T>;
    if (!payload?.id || !payload?.role) return null;

    if (typeof expiresAt !== 'number' || Date.now() > expiresAt) {
      return null;
    }

    const expectedSigningMaterial = `${payload.id}:${payload.role}:${expiresAt}:${nonce}`;
    const expectedSignature = hmacSha256HexSync(getRuntimeIntegrityKey(), expectedSigningMaterial);

    if (!timingSafeEqual(signature, expectedSignature)) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

/**
 * Sanitize plain user input string to prevent stored/reflected XSS
 */
export function sanitizeUserInput(input?: string | null): string {
  if (!input) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
    .trim();
}

/**
 * Generate cryptographically secure 6-digit OTP code (no Math.random fallback)
 */
export function generateCryptographicOtp(): string {
  if (typeof process !== 'undefined' && process.versions?.node) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeCrypto = require('crypto');
    return nodeCrypto.randomInt(100000, 1000000).toString();
  }

  if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    const maxUnbiased = Math.floor(0x100000000 / 900000) * 900000;
    const array = new Uint32Array(1);
    while (true) {
      globalThis.crypto.getRandomValues(array);
      if (array[0] < maxUnbiased) {
        return (100000 + (array[0] % 900000)).toString();
      }
    }
  }

  throw new Error('Cryptographic OTP generation requires Web Crypto or Node crypto.');
}
