/**
 * Masks a Pakistani vehicle registration plate so the public never sees the full plate
 * while keeping enough prefix/suffix characters for the customer to recognise it in person.
 *
 * Examples:
 * - BYU-563     -> B*U-5**
 * - AA-1234     -> A*-1**4
 * - AAAA-123    -> AA*A-1**
 * - LEA-24-9988 -> L*A-24-9**8
 */
export function maskPlate(plate?: string | null): string {
  const clean = (plate ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/([A-Z])(\d)/g, '$1-$2');
  if (!clean) return '';
  const p = clean.split('-').filter(Boolean);
  if (!p.length) return '';
  const a = p[0];
  const i = a.length >> 1;
  p[0] = a.length > 1 ? a.slice(0, i) + '*' + a.slice(i + 1) : '*';
  if (p.length > 1) {
    const q = p[p.length - 1];
    const k = Math.min(2, Math.max(1, q.length - 1));
    const s = Math.ceil((q.length - k) / 2);
    p[p.length - 1] = q.slice(0, s) + '*'.repeat(k) + q.slice(s + k);
  }
  return p.join('-');
}

