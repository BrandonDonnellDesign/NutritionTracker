import { FoodItem, LogEntry, StorageService } from '../types';
import { StorageServiceImpl } from './storage.service';
import { formatLocalDateKey, parseLocalDateKey } from '../utils/dates';
import { cacheRemoteLog } from '@/lib/sync/local-snapshot';

async function parseJson(response: Response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof body?.error === 'string'
        ? body.error
        : body?.error?.message || `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return body;
}

let syncSignedIn = false;

export function setSyncSignedIn(signedIn: boolean) {
  syncSignedIn = signedIn;
}

export function isSyncSignedIn() {
  return syncSignedIn;
}

export class SyncedStorageService implements StorageService {
  private local = new StorageServiceImpl();

  constructor(private signedIn = syncSignedIn) {}

  setSignedIn(signedIn: boolean) {
    this.signedIn = signedIn;
    setSyncSignedIn(signedIn);
  }

  private get isSignedIn() {
    return this.signedIn || syncSignedIn;
  }

  async saveFoodLog(date: Date, entries: LogEntry[]): Promise<void> {
    const stamped = entries.map((entry) => ({
      ...entry,
      updatedAt: new Date().toISOString(),
    }));

    if (!this.isSignedIn) {
      await this.local.saveFoodLog(date, stamped);
      return;
    }

    const response = await fetch('/api/logs', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: formatLocalDateKey(date),
        entries: stamped,
      }),
    });
    const body = await parseJson(response);
    await this.local.saveFoodLog(date, body.entries || stamped);
    cacheRemoteLog(date, body.entries || stamped);
  }

  async loadFoodLog(date: Date): Promise<LogEntry[]> {
    if (!this.isSignedIn) {
      return this.local.loadFoodLog(date);
    }

    try {
      const response = await fetch(`/api/logs?date=${encodeURIComponent(formatLocalDateKey(date))}`);
      const body = await parseJson(response);
      const entries = (body.entries || []).map((entry: LogEntry) => ({
        ...entry,
        timestamp: new Date(entry.timestamp),
      }));
      await this.local.saveFoodLog(date, entries);
      return entries;
    } catch (error) {
      console.warn('Falling back to local food log cache:', error);
      return this.local.loadFoodLog(date);
    }
  }

  async cacheFood(food: FoodItem): Promise<void> {
    return this.local.cacheFood(food);
  }

  async getCachedFood(identifier: string): Promise<FoodItem | null> {
    return this.local.getCachedFood(identifier);
  }

  async clearCache(): Promise<void> {
    return this.local.clearCache();
  }

  async saveCustomFood(food: FoodItem): Promise<FoodItem> {
    const saved = await this.local.saveCustomFood(food);
    if (!this.isSignedIn) return saved;

    const response = await fetch('/api/custom-foods', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(saved),
    });
    const body = await parseJson(response);
    return body.food || saved;
  }

  async loadCustomFoods(): Promise<FoodItem[]> {
    if (!this.isSignedIn) {
      return this.local.loadCustomFoods();
    }

    try {
      const response = await fetch('/api/custom-foods');
      const body = await parseJson(response);
      return body.foods || [];
    } catch (error) {
      console.warn('Falling back to local custom foods:', error);
      return this.local.loadCustomFoods();
    }
  }

  async deleteCustomFood(foodId: string): Promise<void> {
    await this.local.deleteCustomFood(foodId);
    if (!this.isSignedIn) return;

    const response = await fetch(`/api/custom-foods?id=${encodeURIComponent(foodId)}`, {
      method: 'DELETE',
    });
    await parseJson(response);
  }
}

export function dateFromKey(dateKey: string): Date {
  return parseLocalDateKey(dateKey);
}
