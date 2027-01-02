import { getUserPreferredUnits } from './units';
import { isTheme, THEME_STORAGE_KEY, type Theme } from '../contexts/ThemeContext';

export async function syncPreferencesToAccount(theme: Theme): Promise<void> {
  const response = await fetch('/api/preferences', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      units: getUserPreferredUnits(),
      theme,
      updatedAt: new Date().toISOString(),
    }),
  });

  if (!response.ok) {
    throw new Error('Failed to sync preferences');
  }
}

export function readLocalTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (isTheme(saved)) return saved;
  } catch {
    // Ignore storage access errors and keep the dark default.
  }
  return 'dark';
}
