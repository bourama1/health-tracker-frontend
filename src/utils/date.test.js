import { toDateStr } from './date';

test('uses the local day right after and right before midnight', () => {
  expect(toDateStr(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  expect(toDateStr(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
});
