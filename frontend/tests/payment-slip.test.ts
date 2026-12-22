import { describe, expect, it } from 'vitest';
import { getPaymentSlipError } from '../src/lib/paymentSlip';

describe('payment slip validation (strict 3MB limit + all image formats, HEIC & PDF)', () => {
  it.each([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'image/heif',
    'image/avif',
    'application/pdf',
  ])('accepts a valid %s slip at the 3MB size limit', (type) => {
    expect(getPaymentSlipError({ type, size: 3 * 1024 * 1024 })).toBeNull();
  });

  it('returns the exact 3MB max error message when size exceeds 3MB', () => {
    expect(getPaymentSlipError({ type: 'image/jpeg', size: 3 * 1024 * 1024 + 1 })).toBe(
      'Image size is large — max 3MB image for upload is allowed.'
    );
  });

  it.each([
    { type: 'image/png', size: 0 },
    { type: 'image/png', size: 3 * 1024 * 1024 + 1 },
    { type: 'image/svg+xml', size: 100 },
    { type: 'text/html', size: 100 },
    { type: 'application/javascript', size: 100 },
    { type: '', size: 100 },
  ])('rejects invalid or dangerous files: $type, $size bytes', (file) => {
    expect(getPaymentSlipError(file)).not.toBeNull();
  });
});
