import { expect, test } from 'vitest';
import { fullAppUrl, parseOrigins, readStart } from '../src/tool/start';

test('readStart keeps only known values', () => {
  expect(readStart('?goal=email&format=png')).toEqual({ goal: 'email', format: 'png' });
  expect(readStart('?goal=evil&format=gif')).toEqual({});
  expect(readStart('?goal=web&handover=1&from=https%3A%2F%2Fscalir.org')).toEqual({ goal: 'web', handoverFrom: 'https://scalir.org' });
  expect(readStart('?from=https%3A%2F%2Fscalir.org')).toEqual({});
});
test('fullAppUrl', () => {
  expect(fullAppUrl('https://app.scalir.org/', { goal: 'web', format: 'webp' })).toBe('https://app.scalir.org/?goal=web&format=webp');
  expect(fullAppUrl('https://app.scalir.org/', { goal: 'web' }, { from: 'https://scalir.org' })).toBe('https://app.scalir.org/?goal=web&handover=1&from=https%3A%2F%2Fscalir.org');
});
test('readStart ignores handover without from', () => {
  expect(readStart('?handover=1')).toEqual({});
});
test('fullAppUrl handles existing query and no trailing slash', () => {
  expect(fullAppUrl('https://app.scalir.org/?x=1', { goal: 'web' })).toBe('https://app.scalir.org/?x=1&goal=web');
  expect(fullAppUrl('https://app.scalir.org', { goal: 'web' })).toBe('https://app.scalir.org/?goal=web');
});
test('parseOrigins', () => {
  const fb = ['https://a.test'];
  expect(parseOrigins(undefined, fb)).toEqual(fb);
  expect(parseOrigins('', fb)).toEqual(fb);
  expect(parseOrigins('  ', fb)).toEqual(fb);
  expect(parseOrigins('https://scalir.org/ , ,bad', fb)).toEqual(['https://scalir.org']);
});
