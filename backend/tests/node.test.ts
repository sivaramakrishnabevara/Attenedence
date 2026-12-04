import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { calculateHaversineDistanceMeters, isValidCoordinate } from '../src/utils/haversine';
import { escapeCsvField, sanitizeSpreadsheetCell } from '../src/utils/csvSafety';
import { getISTDateString, timeStringToMinutes } from '../src/utils/timezone';
import { createApp } from '../src/server';

test('Haversine returns 0 for identical coordinates', () => {
  assert.equal(calculateHaversineDistanceMeters(17.385, 78.4867, 17.385, 78.4867), 0);
});

test('Haversine calculates realistic short distance', () => {
  const dist = calculateHaversineDistanceMeters(17.385, 78.4867, 17.386, 78.4867);
  assert.ok(dist > 105 && dist < 115);
});

test('Coordinate validation rejects out-of-range values', () => {
  assert.equal(isValidCoordinate(17.385, 78.4867), true);
  assert.equal(isValidCoordinate(91, 78.4867), false);
  assert.equal(isValidCoordinate(17.385, -181), false);
});

test('Spreadsheet formula injection protection prefixes =, +, -, @', () => {
  assert.equal(sanitizeSpreadsheetCell('=CMD()'), "'=CMD()");
  assert.equal(sanitizeSpreadsheetCell('+1234'), "'+1234");
  assert.equal(sanitizeSpreadsheetCell('-1234'), "'-1234");
  assert.equal(sanitizeSpreadsheetCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(sanitizeSpreadsheetCell('EMP-001'), 'EMP-001');
  assert.equal(escapeCsvField('Hello, "World"'), '"Hello, ""World"""');
});

test('IST date boundary conversion works across UTC midnight', () => {
  const utcDate = new Date('2026-05-10T19:00:00.000Z');
  assert.equal(getISTDateString(utcDate), '2026-05-11');
  assert.equal(timeStringToMinutes('09:30:00'), 570);
});

test('Express app blocks unauthenticated protected routes and returns 404 JSON', async () => {
  process.env.NODE_ENV = 'test';
  const app = createApp();

  const empRes = await request(app).get('/api/employees');
  assert.equal(empRes.status, 401);
  assert.equal(empRes.body.success, false);

  const bioRes = await request(app)
    .post('/api/biometrics/register')
    .send({ empId: 'EMP-001', images: ['img'] });
  assert.equal(bioRes.status, 401);

  const notFoundRes = await request(app).get('/api/does-not-exist');
  assert.equal(notFoundRes.status, 404);
  assert.equal(notFoundRes.body.code, 'NOT_FOUND');
});
