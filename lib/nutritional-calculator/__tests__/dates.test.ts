import { formatLocalDateKey, parseLocalDateKey } from '../utils/dates';

describe('local date keys', () => {
  it('formats the local calendar day rather than the UTC day', () => {
    const instant = new Date('2024-01-16T04:00:00.000Z');
    const expected = [
      instant.getFullYear(),
      String(instant.getMonth() + 1).padStart(2, '0'),
      String(instant.getDate()).padStart(2, '0'),
    ].join('-');

    expect(formatLocalDateKey(instant)).toBe(expected);
  });

  it('round-trips a local date key', () => {
    const parsed = parseLocalDateKey('2024-01-15');
    expect(formatLocalDateKey(parsed)).toBe('2024-01-15');
  });
});
