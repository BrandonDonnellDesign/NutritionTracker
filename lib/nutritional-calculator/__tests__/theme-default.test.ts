import { isTheme } from '../contexts/ThemeContext';
import { readLocalTheme } from '../utils/preferences-sync';

describe('Theme defaults', () => {
  const original = window.localStorage;

  beforeEach(() => {
    const store: Record<string, string> = {};
    Object.defineProperty(window, 'localStorage', {
      writable: true,
      value: {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => {
          store[key] = value;
        },
        removeItem: (key: string) => {
          delete store[key];
        },
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'localStorage', {
      writable: true,
      value: original,
    });
  });

  it('defaults to dark when no theme is stored', () => {
    expect(readLocalTheme()).toBe('dark');
  });

  it('accepts only light and dark theme values', () => {
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('light')).toBe(true);
    expect(isTheme('system')).toBe(false);
  });
});
