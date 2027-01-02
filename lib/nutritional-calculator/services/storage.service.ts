/**
 * Storage Service Implementation
 * Provides food log persistence and food item caching with localStorage and IndexedDB fallback
 * Handles storage errors and quota exceeded scenarios
 */

import { StorageService, LogEntry, FoodItem, DailyFoodLog, CachedFood } from '../types';
import { formatLocalDateKey } from '../utils/dates';
import { validateCustomFood } from '../utils/validation';

// Storage keys
const FOOD_LOG_PREFIX = 'nutritional_calculator_log_';
const FOOD_CACHE_PREFIX = 'nutritional_calculator_cache_';
const CUSTOM_FOODS_KEY = 'nutritional_calculator_custom_foods';
const STORAGE_VERSION = 1;
const CACHE_EXPIRY_DAYS = 7;

// IndexedDB configuration
const DB_NAME = 'NutritionalCalculatorDB';
const DB_VERSION = 2;
const FOOD_LOG_STORE = 'foodLogs';
const FOOD_CACHE_STORE = 'foodCache';
const CUSTOM_FOOD_STORE = 'customFoods';

export class StorageServiceImpl implements StorageService {
  private useIndexedDB = false;
  private dbPromise: Promise<IDBDatabase> | null = null;
  private initializationPromise: Promise<void> | null = null;

  constructor() {
    this.initializationPromise = this.initializeStorage();
  }

  /**
   * Initialize storage and determine if IndexedDB fallback is needed
   */
  private async initializeStorage(): Promise<void> {
    // Skip initialization during server-side rendering
    if (typeof window === 'undefined') {
      return;
    }

    try {
      // Test localStorage availability and quota
      const testKey = 'nutritional_calculator_test';
      localStorage.setItem(testKey, 'test');
      localStorage.removeItem(testKey);
    } catch (error) {
      // localStorage not available or quota exceeded, use IndexedDB
      this.useIndexedDB = true;
      await this.initializeIndexedDB();
    }
  }

  /**
   * Ensure storage is initialized before operations
   */
  private async ensureInitialized(): Promise<void> {
    if (this.initializationPromise) {
      await this.initializationPromise;
    }
  }

  /**
   * Initialize IndexedDB for fallback storage
   */
  private async initializeIndexedDB(): Promise<void> {
    // Skip initialization during server-side rendering
    if (typeof window === 'undefined') {
      return;
    }

    if (!('indexedDB' in window)) {
      throw new Error('Neither localStorage nor IndexedDB is available');
    }

    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create food logs store
        if (!db.objectStoreNames.contains(FOOD_LOG_STORE)) {
          const logStore = db.createObjectStore(FOOD_LOG_STORE, { keyPath: 'date' });
          logStore.createIndex('lastModified', 'lastModified', { unique: false });
        }

        // Create food cache store
        if (!db.objectStoreNames.contains(FOOD_CACHE_STORE)) {
          const cacheStore = db.createObjectStore(FOOD_CACHE_STORE, { keyPath: 'key' });
          cacheStore.createIndex('expiresAt', 'expiresAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(CUSTOM_FOOD_STORE)) {
          db.createObjectStore(CUSTOM_FOOD_STORE, { keyPath: 'id' });
        }
      };
    });
  }

  /**
   * Get IndexedDB instance
   */
  private async getDB(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      await this.initializeIndexedDB();
    }
    return this.dbPromise!;
  }

  /**
   * Format date as the user's local calendar day (YYYY-MM-DD).
   */
  private formatDateKey(date: Date): string {
    return formatLocalDateKey(date);
  }

  /**
   * Save food log entries for a specific date
   */
  async saveFoodLog(date: Date, entries: LogEntry[]): Promise<void> {
    await this.ensureInitialized();
    
    const dateKey = this.formatDateKey(date);
    const dailyLog: DailyFoodLog = {
      date: dateKey,
      entries: entries.map(entry => ({
        ...entry,
        timestamp: new Date(entry.timestamp) // Ensure timestamp is Date object
      })),
      lastModified: new Date(),
      version: STORAGE_VERSION
    };

    try {
      if (this.useIndexedDB) {
        await this.saveToIndexedDB(FOOD_LOG_STORE, dailyLog);
      } else {
        await this.saveToLocalStorage(`${FOOD_LOG_PREFIX}${dateKey}`, dailyLog);
      }
    } catch (error) {
      // If primary storage fails, try fallback
      if (!this.useIndexedDB) {
        try {
          this.useIndexedDB = true;
          await this.initializeIndexedDB();
          await this.saveToIndexedDB(FOOD_LOG_STORE, dailyLog);
        } catch (fallbackError) {
          throw new Error(`Failed to save food log: ${error}. Fallback also failed: ${fallbackError}`);
        }
      } else {
        throw new Error(`Failed to save food log: ${error}`);
      }
    }
  }

  /**
   * Load food log entries for a specific date
   */
  async loadFoodLog(date: Date): Promise<LogEntry[]> {
    await this.ensureInitialized();
    
    const dateKey = this.formatDateKey(date);

    try {
      let dailyLog: DailyFoodLog | null = null;

      if (this.useIndexedDB) {
        dailyLog = await this.loadFromIndexedDB(FOOD_LOG_STORE, dateKey);
      } else {
        dailyLog = await this.loadFromLocalStorage(`${FOOD_LOG_PREFIX}${dateKey}`);
      }

      if (!dailyLog) {
        return [];
      }

      // Ensure timestamps are Date objects
      return dailyLog.entries.map(entry => ({
        ...entry,
        timestamp: new Date(entry.timestamp)
      }));
    } catch (error) {
      // If primary storage fails, try fallback
      if (!this.useIndexedDB) {
        try {
          const dailyLog = await this.loadFromIndexedDB(FOOD_LOG_STORE, dateKey) as DailyFoodLog | null;
          return dailyLog ? dailyLog.entries.map((entry: LogEntry) => ({
            ...entry,
            timestamp: new Date(entry.timestamp)
          })) : [];
        } catch (fallbackError) {
          console.warn(`Failed to load food log: ${error}. Fallback also failed: ${fallbackError}`);
          return [];
        }
      } else {
        console.warn(`Failed to load food log: ${error}`);
        return [];
      }
    }
  }

  /**
   * Cache a food item for faster lookup
   */
  async cacheFood(food: FoodItem): Promise<void> {
    await this.ensureInitialized();
    
    const identifier = food.barcode || food.id;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + CACHE_EXPIRY_DAYS);

    const cachedFood: CachedFood = {
      key: identifier,
      food,
      cachedAt: new Date(),
      expiresAt
    };

    try {
      if (this.useIndexedDB) {
        await this.saveToIndexedDB(FOOD_CACHE_STORE, cachedFood);
      } else {
        await this.saveToLocalStorage(`${FOOD_CACHE_PREFIX}${identifier}`, cachedFood);
      }
    } catch (error) {
      // If primary storage fails, try fallback
      if (!this.useIndexedDB) {
        try {
          this.useIndexedDB = true;
          await this.initializeIndexedDB();
          await this.saveToIndexedDB(FOOD_CACHE_STORE, cachedFood);
        } catch (fallbackError) {
          console.warn(`Failed to cache food: ${error}. Fallback also failed: ${fallbackError}`);
        }
      } else {
        console.warn(`Failed to cache food: ${error}`);
      }
    }
  }

  /**
   * Get cached food item by identifier (barcode or food ID)
   */
  async getCachedFood(identifier: string): Promise<FoodItem | null> {
    await this.ensureInitialized();
    
    try {
      let cachedFood: CachedFood | null = null;

      if (this.useIndexedDB) {
        cachedFood = await this.loadFromIndexedDB(FOOD_CACHE_STORE, identifier);
      } else {
        cachedFood = await this.loadFromLocalStorage(`${FOOD_CACHE_PREFIX}${identifier}`);
      }

      if (!cachedFood) {
        return null;
      }

      // Check if cache has expired
      const now = new Date();
      const expiresAt = new Date(cachedFood.expiresAt);
      if (now > expiresAt) {
        // Remove expired cache entry
        await this.removeCachedFood(identifier);
        return null;
      }

      return cachedFood.food;
    } catch (error) {
      console.warn(`Failed to get cached food: ${error}`);
      return null;
    }
  }

  /**
   * Persist a custom food after validating required fields.
   */
  async saveCustomFood(food: FoodItem): Promise<FoodItem> {
    await this.ensureInitialized();

    const validation = validateCustomFood(food);
    if (!validation.isValid) {
      throw new Error(validation.errors.join(' '));
    }

    const customFood: FoodItem = {
      ...food,
      id: food.id?.trim() || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      name: food.name.trim(),
      brand: food.brand?.trim() || undefined,
      servingUnit: food.servingUnit.trim(),
      isCustom: true,
      updatedAt: new Date().toISOString(),
      categories: food.categories?.length ? food.categories : ['Custom'],
    };

    const existing = await this.loadCustomFoods();
    const nextFoods = [...existing.filter(item => item.id !== customFood.id), customFood];

    try {
      if (this.useIndexedDB) {
        await this.saveToIndexedDB(CUSTOM_FOOD_STORE, customFood);
      } else {
        await this.saveToLocalStorage(CUSTOM_FOODS_KEY, nextFoods);
      }
    } catch (error) {
      if (!this.useIndexedDB) {
        this.useIndexedDB = true;
        await this.initializeIndexedDB();
        await this.saveToIndexedDB(CUSTOM_FOOD_STORE, customFood);
      } else {
        throw new Error(`Failed to save custom food: ${error}`);
      }
    }

    return customFood;
  }

  /**
   * Load all saved custom foods.
   */
  async loadCustomFoods(): Promise<FoodItem[]> {
    await this.ensureInitialized();

    try {
      if (this.useIndexedDB) {
        return await this.loadAllFromIndexedDB(CUSTOM_FOOD_STORE);
      }

      const stored = await this.loadFromLocalStorage(CUSTOM_FOODS_KEY);
      return Array.isArray(stored) ? stored : [];
    } catch (error) {
      console.warn(`Failed to load custom foods: ${error}`);
      return [];
    }
  }

  /**
   * Delete a custom food by id.
   */
  async deleteCustomFood(foodId: string): Promise<void> {
    await this.ensureInitialized();

    if (!foodId) {
      throw new Error('Custom food id is required');
    }

    try {
      if (this.useIndexedDB) {
        await this.removeFromIndexedDB(CUSTOM_FOOD_STORE, foodId);
      } else {
        const existing = await this.loadCustomFoods();
        await this.saveToLocalStorage(
          CUSTOM_FOODS_KEY,
          existing.filter(food => food.id !== foodId)
        );
      }
    } catch (error) {
      throw new Error(`Failed to delete custom food: ${error}`);
    }
  }

  /**
   * Clear all cached food items
   */
  async clearCache(): Promise<void> {
    await this.ensureInitialized();
    
    try {
      if (this.useIndexedDB) {
        await this.clearIndexedDBStore(FOOD_CACHE_STORE);
      } else {
        await this.clearLocalStorageByPrefix(FOOD_CACHE_PREFIX);
      }
    } catch (error) {
      console.warn(`Failed to clear cache: ${error}`);
    }
  }

  /**
   * Remove a specific cached food item
   */
  private async removeCachedFood(identifier: string): Promise<void> {
    try {
      if (this.useIndexedDB) {
        await this.removeFromIndexedDB(FOOD_CACHE_STORE, identifier);
      } else {
        localStorage.removeItem(`${FOOD_CACHE_PREFIX}${identifier}`);
      }
    } catch (error) {
      console.warn(`Failed to remove cached food: ${error}`);
    }
  }

  /**
   * Save data to localStorage with error handling
   */
  private async saveToLocalStorage(key: string, data: any): Promise<void> {
    try {
      const serialized = JSON.stringify(data);
      localStorage.setItem(key, serialized);
    } catch (error) {
      if (error instanceof Error && (error.name === 'QuotaExceededError' || error.message.includes('QuotaExceededError'))) {
        // Try to free up space by clearing expired cache entries
        await this.clearExpiredCache();
        // Retry once
        const serialized = JSON.stringify(data);
        localStorage.setItem(key, serialized);
      } else {
        throw error;
      }
    }
  }

  /**
   * Load data from localStorage
   */
  private async loadFromLocalStorage(key: string): Promise<any> {
    const item = localStorage.getItem(key);
    if (!item) {
      return null;
    }
    try {
      return JSON.parse(item);
    } catch (error) {
      console.warn(`Failed to parse stored data for key ${key}: ${error}`);
      localStorage.removeItem(key); // Remove corrupted data
      return null;
    }
  }

  /**
   * Save data to IndexedDB
   */
  private async saveToIndexedDB(storeName: string, data: any): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.put(data);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Load every record from an IndexedDB store
   */
  private async loadAllFromIndexedDB(storeName: string): Promise<any[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Load data from IndexedDB
   */
  private async loadFromIndexedDB(storeName: string, key: string): Promise<any> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.get(key);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Remove data from IndexedDB
   */
  private async removeFromIndexedDB(storeName: string, key: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(key);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Clear an entire IndexedDB store
   */
  private async clearIndexedDBStore(storeName: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Clear localStorage entries by prefix
   */
  private async clearLocalStorageByPrefix(prefix: string): Promise<void> {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  }

  /**
   * Clear expired cache entries to free up space
   */
  private async clearExpiredCache(): Promise<void> {
    const now = new Date();
    
    if (this.useIndexedDB) {
      try {
        const db = await this.getDB();
        const transaction = db.transaction([FOOD_CACHE_STORE], 'readwrite');
        const store = transaction.objectStore(FOOD_CACHE_STORE);
        const index = store.index('expiresAt');
        const range = IDBKeyRange.upperBound(now);
        const request = index.openCursor(range);

        request.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest).result;
          if (cursor) {
            cursor.delete();
            cursor.continue();
          }
        };
      } catch (error) {
        console.warn(`Failed to clear expired IndexedDB cache: ${error}`);
      }
    } else {
      // Clear expired localStorage cache entries
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(FOOD_CACHE_PREFIX)) {
          try {
            const cachedFood: CachedFood = JSON.parse(localStorage.getItem(key)!);
            const expiresAt = new Date(cachedFood.expiresAt);
            if (now > expiresAt) {
              keysToRemove.push(key);
            }
          } catch (error) {
            // Remove corrupted entries
            keysToRemove.push(key);
          }
        }
      }
      keysToRemove.forEach(key => localStorage.removeItem(key));
    }
  }
}