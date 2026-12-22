import { describe, expect, it } from 'vitest';
import {
  TID_PENDING_MARKER,
  evaluateMultiSlipPayment,
  extractSlip,
  formatTransactionRefDisplay,
  isPendingTransactionRef,
  matchPaymentToPrice,
} from '../src/lib/paymentSlipOcr';

describe('payment slip OCR parsing', () => {
  it('reads amount and transaction id from a wallet receipt', () => {
    const text = 'JazzCash\nAmount Sent: Rs. 4,500.00\nTransaction ID: TRX982144\nStatus: Successful';
    expect(extractSlip(text)).toEqual({ amountPkr: 4500, reference: 'TRX982144', referenceConfidence: 'HIGH' });
  });

  it('ignores balances and reads the transferred amount', () => {
    const text = 'Balance 120,000\nTransfer Amount PKR 2,500\nMobile 03001234567\nRef No: RAAST882910';
    const result = extractSlip(text);
    expect(result.amountPkr).toBe(2500);
    expect(result.reference).toBe('RAAST882910');
  });

  it('falls back to a mixed alphanumeric token with low confidence', () => {
    const text = 'Bank transfer successful\nTotal 1200\nK8J2M9QX7L';
    expect(extractSlip(text)).toEqual({ amountPkr: 1200, reference: 'K8J2M9QX7L', referenceConfidence: 'LOW' });
  });

  it('reads multiline Pakistani dark-mode JazzCash / EasyPaisa numeric TIDs without confusing phone numbers', () => {
    const darkReceipt =
      'Transaction Successful\nRs. 3,500\nSent to Rido Technologies\n03001234567\nTID\n0421 8923 1102\nFee Rs. 0';
    expect(extractSlip(darkReceipt)).toEqual({
      amountPkr: 3500,
      reference: '042189231102',
      referenceConfidence: 'HIGH',
    });
  });

  it('reads Meezan / Alfalah FT core banking references and pure numeric fallback TIDs', () => {
    const meezanReceipt = 'Meezan Bank IBFT\nAmount Paid: PKR 12,000/-\nFT263559018274';
    expect(extractSlip(meezanReceipt)).toEqual({
      amountPkr: 12000,
      reference: 'FT263559018274',
      referenceConfidence: 'HIGH',
    });

    const garbledLabelNumericTid = 'Money Transferred\nPKR 4,800\nTo 03219876543\n884920174635';
    expect(extractSlip(garbledLabelNumericTid)).toEqual({
      amountPkr: 4800,
      reference: '884920174635',
      referenceConfidence: 'LOW',
    });
  });

  it('reads 36-char Meezan Bank Raast ISO-20022 Transaction IDs (AMEZNPKKA...) and PKR watermark amounts', () => {
    const meezanRaastSlip =
      'Transaction Successful\nWe Tw Toe eT ow ye\nwe PKR 2,300\nDec 20, 2026 | 8:36 PM\nTransaction ID:\nAMEZNPKKA99760106632121261220203604';
    expect(extractSlip(meezanRaastSlip)).toEqual({
      amountPkr: 2300,
      reference: 'AMEZNPKKA99760106632121261220203604',
      referenceConfidence: 'HIGH',
    });
  });

  it('returns nulls for unreadable text', () => {
    expect(extractSlip('hello world')).toEqual({ amountPkr: null, reference: null, referenceConfidence: null });
  });
});

describe('pending transaction id helpers', () => {
  it('identifies blank, TID_PENDING, and legacy auto-generated placeholders as pending', () => {
    expect(isPendingTransactionRef(null)).toBe(true);
    expect(isPendingTransactionRef('')).toBe(true);
    expect(isPendingTransactionRef(TID_PENDING_MARKER)).toBe(true);
    expect(isPendingTransactionRef('SUBMISSION-1797833615773')).toBe(true);
    expect(isPendingTransactionRef('PAY-833615')).toBe(true);
    expect(isPendingTransactionRef('RAAST882910')).toBe(false);
    expect(isPendingTransactionRef('042189231102')).toBe(false);
  });

  it('formats pending references cleanly as Transaction ID Pending', () => {
    expect(formatTransactionRefDisplay(null)).toBe('Transaction ID Pending');
    expect(formatTransactionRefDisplay('TID_PENDING')).toBe('Transaction ID Pending');
    expect(formatTransactionRefDisplay('SUBMISSION-1797833615')).toBe('Transaction ID Pending');
    expect(formatTransactionRefDisplay('TRX-982144')).toBe('TRX-982144');
  });
});

describe('payment vs package price', () => {
  it('marks exact payment as matched', () => {
    expect(matchPaymentToPrice(4500, 4500)).toEqual({ status: 'MATCHED', shortByPkr: 0 });
  });

  it('marks overpayment as over without a shortfall', () => {
    expect(matchPaymentToPrice(5000, 4500)).toEqual({ status: 'OVER', shortByPkr: 0 });
  });

  it('reports the shortfall when underpaid', () => {
    expect(matchPaymentToPrice(3000, 4500)).toEqual({ status: 'SHORT', shortByPkr: 1500 });
  });

  it('reports unreadable when no amount was found', () => {
    expect(matchPaymentToPrice(null, 4500)).toEqual({ status: 'UNREADABLE', shortByPkr: 0 });
  });

  it('evaluates multi-slip shortfall (4,000 of 5,000 -> 1,000 minus), full confirmation (4,000 + 1,000 -> MATCHED), and overpayment (6,000 -> OVER)', () => {
    const firstSlipOnly = evaluateMultiSlipPayment(
      [{ amountPkr: 4000, reference: 'AMEZNPKKA99760106632121261220203604' }],
      5000
    );
    expect(firstSlipOnly).toEqual({
      status: 'SHORT',
      totalDetectedPkr: 4000,
      readableSlipCount: 1,
      shortByPkr: 1000,
      excessPkr: 0,
      combinedReferences: ['AMEZNPKKA99760106632121261220203604'],
    });

    const bothSlips = evaluateMultiSlipPayment(
      [
        { amountPkr: 4000, reference: 'AMEZNPKKA99760106632121261220203604' },
        { amountPkr: 1000, reference: '042189231102' },
      ],
      5000
    );
    expect(bothSlips).toEqual({
      status: 'MATCHED',
      totalDetectedPkr: 5000,
      readableSlipCount: 2,
      shortByPkr: 0,
      excessPkr: 0,
      combinedReferences: ['AMEZNPKKA99760106632121261220203604', '042189231102'],
    });

    const overPaid = evaluateMultiSlipPayment([{ amountPkr: 5500, reference: 'TRX999111' }], 5000);
    expect(overPaid.status).toBe('OVER');
    expect(overPaid.shortByPkr).toBe(0);
  });
});
