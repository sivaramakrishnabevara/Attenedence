import { describe, expect, it } from 'vitest';
import { calculateHaversineDistanceMeters, isValidCoordinate } from '../src/utils/haversine';
import { escapeCsvField, sanitizeSpreadsheetCell } from '../src/utils/csvSafety';
import { getISTDateString, timeStringToMinutes } from '../src/utils/timezone';

describe('Haversine & Coordinate Validation', () => {
  it('returns 0 meters for identical coordinates', () => {
    expect(calculateHaversineDistanceMeters(17.385, 78.4867, 17.385, 78.4867)).toBe(0);
  });

  it('calculates realistic short distance (~111m for 0.001 deg latitude)', () => {
    const dist = calculateHaversineDistanceMeters(17.385, 78.4867, 17.386, 78.4867);
    expect(dist).toBeGreaterThan(105);
    expect(dist).toBeLessThan(115);
  });

  it('validates coordinates properly', () => {
    expect(isValidCoordinate(17.385, 78.4867)).toBe(true);
    expect(isValidCoordinate(91, 78.4867)).toBe(false);
    expect(isValidCoordinate(17.385, -181)).toBe(false);
    expect(isValidCoordinate(NaN, 0)).toBe(false);
  });
});

describe('Spreadsheet & CSV Formula Injection Protection', () => {
  it('prefixes dangerous formula characters with single quote', () => {
    expect(sanitizeSpreadsheetCell('=CMD()')).toBe("'=CMD()");
    expect(sanitizeSpreadsheetCell('+1234')).toBe("'+1234");
    expect(sanitizeSpreadsheetCell('-1234')).toBe("'-1234");
    expect(sanitizeSpreadsheetCell('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('leaves normal values unchanged', () => {
    expect(sanitizeSpreadsheetCell('EMP-001')).toBe('EMP-001');
    expect(sanitizeSpreadsheetCell(null)).toBe('');
  });

  it('escapes commas and quotes in CSV fields', () => {
    expect(escapeCsvField('Hello, "World"')).toBe('"Hello, ""World"""');
  });
});

describe('IST Timezone Helpers', () => {
  it('converts UTC midnight boundary to IST date (UTC 19:00 = next day IST 00:30)', () => {
    const utcDate = new Date('2026-05-10T19:00:00.000Z');
    expect(getISTDateString(utcDate)).toBe('2026-05-11');
  });

  it('parses HH:mm:ss to minutes', () => {
    expect(timeStringToMinutes('09:30:00')).toBe(570);
  });
});
