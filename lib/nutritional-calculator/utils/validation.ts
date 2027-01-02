/**
 * Validation utilities for the Nutritional Calculator
 */

import {
  NutritionalInfo,
  ValidationResult,
  BarcodeValidationResult,
  FoodItem,
} from '../types';
import { isServingUnit } from './units';

const MAX_FOOD_NAME_LENGTH = 120;
const MAX_BRAND_LENGTH = 80;

function emptyResult(): ValidationResult {
  return { isValid: true, errors: [], warnings: [] };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function validateNutritionalData(nutrition: NutritionalInfo): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const required: Array<keyof Pick<NutritionalInfo, 'calories' | 'protein' | 'carbohydrates' | 'fat'>> = [
    'calories',
    'protein',
    'carbohydrates',
    'fat',
  ];

  for (const field of required) {
    const value = nutrition[field];
    if (!isFiniteNumber(value)) {
      errors.push(`${field} must be a valid number`);
    } else if (value < 0) {
      errors.push(`${field} cannot be negative`);
    }
  }

  if (isFiniteNumber(nutrition.calories) && nutrition.calories > 9999) {
    warnings.push('Calories value seems extremely high');
  }

  const optional: Array<keyof Pick<NutritionalInfo, 'fiber' | 'sugar' | 'sodium' | 'cholesterol'>> = [
    'fiber',
    'sugar',
    'sodium',
    'cholesterol',
  ];

  for (const field of optional) {
    const value = nutrition[field];
    if (value === undefined) continue;
    if (!isFiniteNumber(value)) {
      errors.push(`${field} must be a valid number`);
    } else if (value < 0) {
      errors.push(`${field} cannot be negative`);
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

export function validateBarcodeFormat(barcode: string): BarcodeValidationResult {
  if (!barcode || typeof barcode !== 'string') {
    return { isValid: false, error: 'Barcode must be a non-empty string' };
  }

  const cleaned = barcode.replace(/\D/g, '');
  if (cleaned.length < 6 || cleaned.length > 18) {
    return { isValid: false, error: 'Barcode must contain 6 to 18 digits' };
  }

  return { isValid: true, normalizedCode: cleaned };
}

export function validateServingSize(servingSize: number, unit: string): ValidationResult {
  const result = emptyResult();

  if (!isFiniteNumber(servingSize) || servingSize <= 0) {
    result.errors.push('Serving size must be greater than 0');
  } else if (servingSize > 10000) {
    result.errors.push('Serving size is too large');
  }

  if (!unit || typeof unit !== 'string' || !unit.trim()) {
    result.errors.push('Serving unit is required');
  }

  result.isValid = result.errors.length === 0;
  return result;
}

export function validateCustomFood(food: Partial<FoodItem> | null | undefined): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!food || typeof food !== 'object') {
    return { isValid: false, errors: ['Custom food is required'], warnings };
  }

  const name = typeof food.name === 'string' ? food.name.trim() : '';
  if (!name) {
    errors.push('Food name is required');
  } else if (name.length > MAX_FOOD_NAME_LENGTH) {
    errors.push(`Food name must be ${MAX_FOOD_NAME_LENGTH} characters or fewer`);
  }

  if (food.brand !== undefined) {
    if (typeof food.brand !== 'string') {
      errors.push('Brand must be a string');
    } else if (food.brand.trim().length > MAX_BRAND_LENGTH) {
      errors.push(`Brand must be ${MAX_BRAND_LENGTH} characters or fewer`);
    }
  }

  const serving = validateServingSize(food.servingSize as number, food.servingUnit || '');
  errors.push(...serving.errors);

  if (food.servingUnit && !isServingUnit(food.servingUnit) && food.servingUnit.trim().length > 24) {
    errors.push('Serving unit is too long');
  }

  if (!food.nutritionalInfo) {
    errors.push('Nutritional information is required');
  } else {
    const nutrition = validateNutritionalData(food.nutritionalInfo);
    errors.push(...nutrition.errors);
    warnings.push(...nutrition.warnings);
  }

  if (food.barcode) {
    const barcode = validateBarcodeFormat(food.barcode);
    if (!barcode.isValid) {
      errors.push(barcode.error || 'Invalid barcode');
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

export function normalizeCustomFood(food: FoodItem): FoodItem {
  return {
    ...food,
    id: food.id?.trim() || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    name: food.name.trim(),
    brand: food.brand?.trim() || undefined,
    barcode: food.barcode?.replace(/\D/g, '') || undefined,
    servingUnit: food.servingUnit.trim(),
    categories: food.categories?.length ? food.categories : ['Custom'],
  };
}
