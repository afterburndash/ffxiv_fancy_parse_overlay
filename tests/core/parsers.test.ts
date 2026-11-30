import { describe, expect, it } from 'vitest';
import {
  parseActDurationMs,
  parseActMaxHit,
  parseActNumber,
  parseActPercent,
  parseBoolean,
  parseClockDurationMs,
  parseHexId,
  parseLogTimestamp,
  readNonEmptyString,
} from '@/core/combat/parsers';

describe('parseActNumber', () => {
  it('accepts plain and comma-separated numbers', () => {
    expect(parseActNumber('1234.5')).toBe(1234.5);
    expect(parseActNumber('1,234,567')).toBe(1_234_567);
    expect(parseActNumber(-12.5)).toBe(-12.5);
    expect(parseActNumber(42)).toBe(42);
    expect(parseActNumber('1,234,567.8')).toBe(1_234_567.8);
    expect(parseActNumber('327394')).toBe(327_394);
  });

  it('rejects a decimal comma instead of dropping it', () => {
    expect(parseActNumber('327394,16')).toBeUndefined();
    expect(parseActNumber('1,23')).toBeUndefined();
    expect(parseActPercent('12,5%')).toBeUndefined();
  });

  it('returns undefined for placeholders and non-finite values', () => {
    expect(parseActNumber('---')).toBeUndefined();
    expect(parseActNumber('')).toBeUndefined();
    expect(parseActNumber('N/A')).toBeUndefined();
    expect(parseActNumber('1e3')).toBeUndefined();
    expect(parseActNumber(Number.NaN)).toBeUndefined();
    expect(parseActNumber(null)).toBeUndefined();
  });
});

describe('parseActPercent', () => {
  it('strips a trailing percent sign', () => {
    expect(parseActPercent('38.0%')).toBe(38);
    expect(parseActPercent(' 12.5 % ')).toBe(12.5);
    expect(parseActPercent(7)).toBe(7);
  });

  it('rejects placeholders', () => {
    expect(parseActPercent('—')).toBeUndefined();
    expect(parseActPercent('---')).toBeUndefined();
  });
});

describe('parseActDurationMs', () => {
  it('parses ACT seconds and clock durations', () => {
    expect(parseActDurationMs('330.0')).toBe(330_000);
    expect(parseActDurationMs(12)).toBe(12_000);
    expect(parseActDurationMs('05:30')).toBe(330_000);
    expect(parseActDurationMs('1:02:03')).toBe(3_723_000);
  });

  it('rejects malformed clock durations', () => {
    expect(parseActDurationMs('05:70')).toBeUndefined();
    expect(parseActDurationMs('1:70:00')).toBeUndefined();
    expect(parseActDurationMs('')).toBeUndefined();
    expect(parseActDurationMs('-4')).toBeUndefined();
  });
});

describe('parseClockDurationMs', () => {
  it('accepts seconds without a leading zero', () => {
    expect(parseClockDurationMs('0:05')).toBe(5_000);
  });
});

describe('parseBoolean', () => {
  it('understands strings, numbers and booleans', () => {
    expect(parseBoolean('true')).toBe(true);
    expect(parseBoolean('FALSE')).toBe(false);
    expect(parseBoolean('1')).toBe(true);
    expect(parseBoolean(0)).toBe(false);
    expect(parseBoolean(true)).toBe(true);
    expect(parseBoolean('yes')).toBeUndefined();
    expect(parseBoolean(undefined)).toBeUndefined();
  });
});

describe('readNonEmptyString', () => {
  it('trims strings and rejects empty values', () => {
    expect(readNonEmptyString('  Aria Voss  ')).toBe('Aria Voss');
    expect(readNonEmptyString('   ')).toBeUndefined();
    expect(readNonEmptyString(42)).toBeUndefined();
  });
});

describe('parseLogTimestamp', () => {
  it('accepts FFXIV fractional-second timestamps with offsets', () => {
    const value = '2026-11-27T10:15:30.1234567+09:00';
    expect(parseLogTimestamp(value)).toBe(Date.parse(value));
    expect(parseLogTimestamp(value)).toBeTypeOf('number');
  });

  it('returns undefined for invalid timestamps', () => {
    expect(parseLogTimestamp('not-a-date')).toBeUndefined();
    expect(parseLogTimestamp(undefined)).toBeUndefined();
  });
});

describe('parseHexId', () => {
  it('parses network IDs as hexadecimal', () => {
    expect(parseHexId('1A2B')).toBe(6699);
    expect(parseHexId('0')).toBe(0);
    expect(parseHexId(undefined)).toBeUndefined();
  });
});

describe('parseActMaxHit', () => {
  it('splits ability names at the final damage segment', () => {
    expect(parseActMaxHit("Heavens' Thrust-102772")).toEqual({
      name: "Heavens' Thrust",
      amount: 102_772,
    });
    expect(parseActMaxHit('Nobono Nobo-Fire-249')).toEqual({
      name: 'Nobono Nobo-Fire',
      amount: 249,
    });
    expect(parseActMaxHit('Starcross-206000')).toEqual({
      name: 'Starcross',
      amount: 206_000,
    });
  });

  it('returns the name when no trailing damage is present', () => {
    expect(parseActMaxHit('Starcross')).toEqual({ name: 'Starcross' });
    expect(parseActMaxHit('---')).toEqual({});
    expect(parseActMaxHit(undefined)).toEqual({});
  });
});
