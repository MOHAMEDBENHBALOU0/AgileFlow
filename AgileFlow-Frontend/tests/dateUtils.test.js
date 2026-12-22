import { formatDateInput, isValidDate, parseDateInput } from '../src/utils/projectProgress';

describe('date utilities', () => {
  test('validates calendar dates without timezone conversion', () => {
    expect(isValidDate('2026-12-21')).toBe(true);
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2026-13-01')).toBe(false);
  });

  test('round trips a selected local date as YYYY-MM-DD', () => {
    const selected = parseDateInput('2026-12-21');
    expect(formatDateInput(selected)).toBe('2026-12-21');
  });

  test('rejects empty optional dates', () => {
    expect(isValidDate('')).toBe(false);
    expect(isValidDate(null)).toBe(false);
  });
});
