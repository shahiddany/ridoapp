import { describe, it, expect } from 'vitest';
import { maskPlate } from '../src/lib/plate';

describe('maskPlate (server-side number plate masking)', () => {
  it('masks standard 3-letter 3-digit plates (BYU-563 -> B*U-5**)', () => {
    expect(maskPlate('BYU-563')).toBe('B*U-5**');
  });

  it('masks 2-letter 4-digit plates (AA-1234 -> A*-1**4)', () => {
    expect(maskPlate('AA-1234')).toBe('A*-1**4');
  });

  it('masks 4-letter 3-digit plates (AAAA-123 -> AA*A-1**)', () => {
    expect(maskPlate('AAAA-123')).toBe('AA*A-1**');
  });

  it('masks 3-part year plates (LEA-24-9988 -> L*A-24-9**8)', () => {
    expect(maskPlate('LEA-24-9988')).toBe('L*A-24-9**8');
  });

  it('normalises plates without hyphens or with spaces / lowercase', () => {
    expect(maskPlate('BYU563')).toBe('B*U-5**');
    expect(maskPlate('byu 563')).toBe('B*U-5**');
  });

  it('returns empty string for empty or null input', () => {
    expect(maskPlate('')).toBe('');
    expect(maskPlate('   ')).toBe('');
    expect(maskPlate(null)).toBe('');
    expect(maskPlate(undefined)).toBe('');
  });
});

