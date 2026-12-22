export type PaymentMatchStatus = 'MATCHED' | 'OVER' | 'SHORT' | 'UNREADABLE';

export interface SlipExtraction {
  amountPkr: number | null;
  reference: string | null;
  referenceConfidence: 'HIGH' | 'LOW' | null;
  engine?:
    | 'GEMINI_VISION'
    | 'GROQ_VISION'
    | 'XAI_GROK_VISION'
    | 'OCR_SPACE'
    | 'SERVER_TESSERACT'
    | 'BROWSER_TESSERACT'
    | 'DISABLED'
    | null;
  ocrDisabled?: boolean;
}

export interface PaymentMatch {
  status: PaymentMatchStatus;
  shortByPkr: number;
}

export interface MultiSlipItem {
  amountPkr: number | null;
  reference?: string | null;
}

export interface MultiSlipEvaluation {
  status: PaymentMatchStatus;
  totalDetectedPkr: number;
  readableSlipCount: number;
  shortByPkr: number;
  excessPkr: number;
  combinedReferences: string[];
}

export const TID_PENDING_MARKER = 'TID_PENDING';

/**
 * Returns true when a payment reference is missing, explicitly marked pending,
 * or carries a legacy auto-generated submission placeholder rather than a real bank/wallet TID.
 */
export function isPendingTransactionRef(ref?: string | null): boolean {
  if (!ref) return true;
  const trimmed = String(ref).trim().toUpperCase();
  if (!trimmed) return true;
  if (
    trimmed === TID_PENDING_MARKER ||
    trimmed === 'TRANSACTION ID PENDING' ||
    trimmed === 'PENDING' ||
    trimmed === 'PENDING-DEPOSIT' ||
    trimmed === 'N/A' ||
    trimmed === 'NONE'
  ) {
    return true;
  }
  if (/^SUBMISSION-\d+$/.test(trimmed)) return true;
  if (/^PAY-\d{6}$/.test(trimmed)) return true;
  return false;
}

/**
 * Formats any stored payment_reference for display across Partner, Agent, and Super Admin views.
 */
export function formatTransactionRefDisplay(ref?: string | null): string {
  if (isPendingTransactionRef(ref)) return 'Transaction ID Pending';
  return String(ref).trim();
}

const AMOUNT_KEYWORD =
  /(?:rs\.?|pkr|amount(?:\s+(?:sent|paid|transferred|debited|received))?|transfer\s+amount|total(?:\s+(?:amount|paid))?|amt|paid|sent|transferred|debited)\s*[:.-]?\s*(?:rs\.?|pkr)?\s*(\d{1,3}(?:,\d{3})+|\d{2,7})(?:\.(\d{1,2}))?(?:\s*\/-)?/gi;

// Same-line or next-line receipt reference labels across Pakistani banks & mobile wallets:
// JazzCash (TID), EasyPaisa (Transaction ID / ID#), Raast (Raast ID / IBFT Ref, Meezan Raast AMEZNPKKA... up to 44 chars),
// Meezan / Alfalah / HBL / UBL / Sadapay / Nayapay (FT..., STAN, RRN, Trace ID, Sequence No, Order ID, Reference No)
const REFERENCE_LABEL_MULTILINE =
  /(?:transaction\s*(?:id|no\.?|number|code|ref(?:erence)?)?|trans\.?\s*(?:id|no\.?)|\btid\b|trx\s*(?:id|no\.?)?|txn\s*(?:id|no\.?)?|tracking\s*(?:id|no\.?)|trace\s*(?:id|no\.?)|reference\s*(?:id|no\.?|number|code)?|\bref\b\s*(?:no\.?|id|#)?|raast\s*(?:id|ref(?:erence)?)?|ibft\s*(?:ref(?:erence)?|id|no\.?)|receipt\s*(?:no\.?|id|number)|\brrn\b|\bstan\b|sequence\s*(?:no\.?|id)|order\s*(?:id|no\.?)|voucher\s*(?:no\.?|id)|id\s*#)\s*[:#-]?\s*(?:\r?\n\s*)?([A-Z0-9][A-Z0-9 -]{4,48}[A-Z0-9])/gi;

// Bank core-banking & Raast ISO-20022 prefixes:
// Meezan Raast (AMEZNPKKA...), HBL (AHABBPKKA...), UBL (AUNILPKKA...), Alfalah (AALFHPKKA...), MCB (AMUCBPKKA...), Allied (AABPAPKKA...), SadaPay/NayaPay/1Link Raast (A[A-Z]{4}PKKA...), FT26..., RAAST..., TRX..., TXN..., IBFT..., TID...
const BANK_PREFIX_TOKEN =
  /\b(?:A[A-Z]{3,4}PK[A-Z0-9]{12,42}|FT\d{8,24}|RAAST[-_]?[A-Z0-9]{5,40}|IBFT[-_]?[A-Z0-9]{5,40}|TR[XN][-_]?[A-Z0-9]{5,36}|TID[-_]?[0-9]{6,24})\b/i;

const MIXED_TOKEN = /\b(?=[A-Z0-9-]*\d)(?=[A-Z0-9-]*[A-Z])[A-Z0-9-]{8,46}\b/g;

// Purely numeric 9-24 digit Transaction IDs (JazzCash 11-12 digit TID, EasyPaisa 10-13 digit ID, RRN 12-digit, IBFT 9-20 digit)
const PURE_NUMERIC_TID_LINE = /(?:^|\s)(\d{4}\s\d{4}\s\d{3,8}|\d{9,24})(?=\s|$)/g;

const EXCLUDED_WORDS = new Set([
  'SUCCESSFUL',
  'COMPLETED',
  'TRANSFERRED',
  'TRANSACTION',
  'REFERENCE',
  'JAZZCASH',
  'EASYPAISA',
  'MEEZANBANK',
  'BANKTRANSFER',
]);

function isLikelyPkPhone(digitsOnly: string): boolean {
  // 03XXXXXXXXX (11 digits) or 923XXXXXXXXX (12 digits)
  return /^03\d{9}$/.test(digitsOnly) || /^923\d{9}$/.test(digitsOnly);
}

function isLikelyIbanOrAccountContext(fullText: string, matchIndex: number): boolean {
  const prefixWindow = fullText.slice(Math.max(0, matchIndex - 32), matchIndex).toLowerCase();
  return /(?:iban|account|acc\s*no|a\/c|mobile|phone|from|to\s+account|beneficiary|wallet\s*no|cnic)\s*[:#-]?\s*$/.test(
    prefixWindow
  );
}

function cleanCapturedReference(raw: string): string | null {
  // Collapse internal spaces ONLY if it looks like a spaced numeric TID (e.g. "0421 8923 1102"),
  // otherwise stop at the first whitespace/newline boundary so trailing words aren't swallowed.
  const trimmed = raw.trim();
  let candidate: string;
  if (/^\d{3,6}(?:\s+\d{3,6}){1,3}$/.test(trimmed)) {
    candidate = trimmed.replace(/\s+/g, '');
  } else {
    candidate = trimmed.split(/\s+/)[0] || '';
  }
  candidate = candidate.replace(/^[:#-]+|[:#.,;-]+$/g, '').toUpperCase();
  if (candidate.length < 6 || candidate.length > 48) return null;
  if (!/\d/.test(candidate)) return null;
  if (EXCLUDED_WORDS.has(candidate)) return null;
  const digitsOnly = candidate.replace(/\D/g, '');
  if (digitsOnly === candidate && isLikelyPkPhone(digitsOnly)) return null;
  // Ignore date-like tokens e.g. 21-12-2026 or 2026-12-21
  if (/^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}$/.test(candidate)) return null;
  return candidate;
}

function parseAmount(raw: string, decimals?: string): number {
  const whole = Number(raw.replace(/,/g, ''));
  return decimals ? Number(`${whole}.${decimals}`) : whole;
}

export function extractAmountPkr(text: string): number | null {
  const candidates: number[] = [];
  const pattern = new RegExp(AMOUNT_KEYWORD.source, 'gi');
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    // Ignore balances ("Available Balance: Rs. 120,000" / "Remaining Balance PKR ...")
    const before = text.slice(Math.max(0, match.index - 22), match.index).toLowerCase();
    if (/balance\s*[:.]?\s*$/.test(before)) continue;
    const value = parseAmount(match[1], match[2]);
    if (value >= 1 && value <= 10_000_000) candidates.push(value);
  }
  if (candidates.length === 0) return null;
  return Math.max(...candidates);
}

export function extractReference(text: string): { reference: string; confidence: 'HIGH' | 'LOW' } | null {
  // 1. Explicit receipt label (same-line or next-line) -> HIGH confidence
  const labelPattern = new RegExp(REFERENCE_LABEL_MULTILINE.source, 'gi');
  let match: RegExpExecArray | null;
  while ((match = labelPattern.exec(text)) !== null) {
    const cleaned = cleanCapturedReference(match[1]);
    if (cleaned) {
      return { reference: cleaned, confidence: 'HIGH' };
    }
  }

  // 2. Known Pakistani bank/wallet transaction prefix -> HIGH confidence
  const prefixed = text.match(BANK_PREFIX_TOKEN);
  if (prefixed) {
    const cleaned = cleanCapturedReference(prefixed[0]);
    if (cleaned) return { reference: cleaned, confidence: 'HIGH' };
  }

  // 3. Mixed alphanumeric token (excluding PKxx IBANs which are 24 chars starting with PK + 2 digits + 4 letters) -> LOW confidence
  const mixedPattern = new RegExp(MIXED_TOKEN.source, 'g');
  while ((match = mixedPattern.exec(text)) !== null) {
    const token = match[0].toUpperCase();
    if (/^PK\d{2}[A-Z]{4}\d{10,16}$/.test(token)) continue;
    if (isLikelyIbanOrAccountContext(text, match.index)) continue;
    const cleaned = cleanCapturedReference(token);
    if (cleaned) return { reference: cleaned, confidence: 'LOW' };
  }

  // 4. Purely numeric 9-18 digit Transaction ID (JazzCash / EasyPaisa / Raast STAN/RRN when OCR garbles the "TID" label on dark mode) -> LOW confidence
  const numPattern = new RegExp(PURE_NUMERIC_TID_LINE.source, 'g');
  while ((match = numPattern.exec(text)) !== null) {
    const rawDigits = match[1].replace(/\s+/g, '');
    if (isLikelyPkPhone(rawDigits)) continue;
    // Skip 13-digit CNICs if preceded by CNIC
    if (isLikelyIbanOrAccountContext(text, match.index)) continue;
    if (rawDigits.length >= 9 && rawDigits.length <= 24) {
      return { reference: rawDigits, confidence: 'LOW' };
    }
  }

  return null;
}

export function extractSlip(text: string): SlipExtraction {
  const reference = extractReference(text);
  return {
    amountPkr: extractAmountPkr(text),
    reference: reference?.reference ?? null,
    referenceConfidence: reference?.confidence ?? null,
  };
}

export function matchPaymentToPrice(paidPkr: number | null, pricePkr: number): PaymentMatch {
  if (paidPkr === null) return { status: 'UNREADABLE', shortByPkr: 0 };
  if (paidPkr + 1 >= pricePkr && paidPkr - 1 <= pricePkr) return { status: 'MATCHED', shortByPkr: 0 };
  if (paidPkr > pricePkr) return { status: 'OVER', shortByPkr: 0 };
  return { status: 'SHORT', shortByPkr: Math.round(pricePkr - paidPkr) };
}

/**
 * Evaluates 1 or more uploaded receipt slips against the required package total:
 * - Sums all readable slip amounts (e.g. Slip 1 = PKR 4,000 + Slip 2 = PKR 1,000 => PKR 5,000)
 * - If total < expected: status = 'SHORT', shortByPkr = remaining minus balance (e.g. PKR 1,000)
 * - If total == expected: status = 'MATCHED'
 * - If total > expected: status = 'OVER' (caller hides extra-amount notice per business rule)
 * - Deduplicates & combines detected Transaction IDs across slips (`TID1 + TID2`).
 */
export function evaluateMultiSlipPayment(
  slips: MultiSlipItem[],
  expectedTotalPkr: number
): MultiSlipEvaluation {
  let totalDetectedPkr = 0;
  let readableSlipCount = 0;
  const refSet = new Set<string>();

  for (const s of slips) {
    if (typeof s.amountPkr === 'number' && Number.isFinite(s.amountPkr) && s.amountPkr > 0) {
      totalDetectedPkr += Math.round(s.amountPkr);
      readableSlipCount += 1;
    }
    if (s.reference && !isPendingTransactionRef(s.reference)) {
      const clean = String(s.reference).trim().toUpperCase();
      if (clean) refSet.add(clean);
    }
  }

  const combinedReferences = Array.from(refSet);
  if (readableSlipCount === 0) {
    return {
      status: 'UNREADABLE',
      totalDetectedPkr: 0,
      readableSlipCount: 0,
      shortByPkr: 0,
      excessPkr: 0,
      combinedReferences,
    };
  }

  const match = matchPaymentToPrice(totalDetectedPkr, expectedTotalPkr);
  return {
    status: match.status,
    totalDetectedPkr,
    readableSlipCount,
    shortByPkr: match.shortByPkr,
    excessPkr: match.status === 'OVER' ? Math.max(0, Math.round(totalDetectedPkr - expectedTotalPkr)) : 0,
    combinedReferences,
  };
}
