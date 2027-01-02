import { StorageServiceImpl } from '../services/storage.service';
import { validateCustomFood } from '../utils/validation';
import { FoodItem } from '../types';

const validCustomFood = (): FoodItem => ({
  id: 'custom-apple',
  name: 'Homemade Apple Sauce',
  brand: 'Kitchen',
  servingSize: 120,
  servingUnit: 'g',
  nutritionalInfo: {
    calories: 80,
    protein: 0.4,
    carbohydrates: 20,
    fat: 0.2,
  },
  isCustom: true,
});

describe('Custom food persistence and validation', () => {
  let storageService: StorageServiceImpl;
  let store: Record<string, string>;

  beforeEach(() => {
    store = {};
    Object.defineProperty(window, 'localStorage', {
      writable: true,
      value: {
        getItem: jest.fn((key: string) => store[key] ?? null),
        setItem: jest.fn((key: string, value: string) => {
          store[key] = value;
        }),
        removeItem: jest.fn((key: string) => {
          delete store[key];
        }),
        clear: jest.fn(() => {
          store = {};
        }),
        key: jest.fn(),
        length: 0,
      },
    });

    storageService = new StorageServiceImpl();
  });

  it('rejects custom foods that are missing a name or have invalid nutrition', () => {
    const missingName = validateCustomFood({ ...validCustomFood(), name: '  ' });
    const negativeCalories = validateCustomFood({
      ...validCustomFood(),
      nutritionalInfo: { ...validCustomFood().nutritionalInfo, calories: -1 },
    });

    expect(missingName.isValid).toBe(false);
    expect(negativeCalories.isValid).toBe(false);
  });

  it('saves, loads, and deletes a valid custom food', async () => {
    const saved = await storageService.saveCustomFood(validCustomFood());
    expect(saved.isCustom).toBe(true);

    const loaded = await storageService.loadCustomFoods();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe('Homemade Apple Sauce');

    await storageService.deleteCustomFood(saved.id);
    await expect(storageService.loadCustomFoods()).resolves.toEqual([]);
  });

  it('refuses to persist an invalid custom food', async () => {
    await expect(
      storageService.saveCustomFood({ ...validCustomFood(), name: '', servingSize: 0 })
    ).rejects.toThrow(/name|serving/i);
  });
});
