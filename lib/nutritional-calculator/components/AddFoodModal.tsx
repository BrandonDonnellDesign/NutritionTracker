/**
 * Add Food Modal Component
 * Enhanced modal for adding food items with barcode scanner and search integration
 * Requirements: 1.5, 2.2, 3.1
 */

import React, { useEffect, useState } from 'react';
import { FoodItem } from '../types';
import { BarcodeScanner } from './BarcodeScanner';
import { FoodSearch } from './FoodSearch';
import { UnitSelector } from './UnitSelector';
import { CustomFoodList } from './CustomFoodList';
import { FoodDatabaseServiceImpl } from '../services/food-database.service';
import { NutritionCalculatorServiceImpl } from '../services/nutrition-calculator.service';
import { SyncedStorageService } from '../services/synced-storage.service';
import { validateCustomFood } from '../utils/validation';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/lib/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/lib/ui/tabs';
import { Button } from '@/lib/ui/button';
import { Input } from '@/lib/ui/input';
import { Label } from '@/lib/ui/label';
import { Search, Scan, Plus, Calculator } from 'lucide-react';
import { 
  ServingUnit, 
  convertUnits, 
  getCompatibleUnits,
  formatUnit,
  toServingUnit,
  getUserPreferredUnits,
  isWeightUnit,
  isVolumeUnit,
} from '../utils/units';

const nutritionCalculator = new NutritionCalculatorServiceImpl();

interface AddFoodModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFoodSelect: (food: FoodItem) => void;
  initialTab?: 'search' | 'scanner' | 'custom';
  editingFood?: FoodItem | null;
  onCustomFoodsChange?: () => void;
}

function emptyCustomForm() {
  return {
    name: '',
    brand: '',
    servingSize: '100',
    servingUnit: 'g' as ServingUnit,
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
  };
}

export function AddFoodModal({
  isOpen,
  onClose,
  onFoodSelect,
  initialTab = 'search',
  editingFood = null,
  onCustomFoodsChange,
}: AddFoodModalProps) {
  const [activeTab, setActiveTab] = useState<'search' | 'scanner' | 'custom'>(initialTab);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [servingSize, setServingSize] = useState<number>(0);
  const [servingUnit, setServingUnit] = useState<ServingUnit>('g');
  const [isScannerActive, setIsScannerActive] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [customFoods, setCustomFoods] = useState<FoodItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(editingFood?.id ?? null);
  const [customName, setCustomName] = useState(editingFood?.name ?? '');
  const [customBrand, setCustomBrand] = useState(editingFood?.brand ?? '');
  const [customServingSize, setCustomServingSize] = useState(editingFood ? String(editingFood.servingSize) : '100');
  const [customServingUnit, setCustomServingUnit] = useState<ServingUnit>(
    editingFood ? toServingUnit(editingFood.servingUnit) : 'g'
  );
  const [customCalories, setCustomCalories] = useState(editingFood ? String(editingFood.nutritionalInfo.calories) : '');
  const [customProtein, setCustomProtein] = useState(editingFood ? String(editingFood.nutritionalInfo.protein) : '');
  const [customCarbs, setCustomCarbs] = useState(editingFood ? String(editingFood.nutritionalInfo.carbohydrates) : '');
  const [customFat, setCustomFat] = useState(editingFood ? String(editingFood.nutritionalInfo.fat) : '');
  const [customError, setCustomError] = useState<string[] | null>(null);

  const refreshCustomFoods = async () => {
    try {
      const storage = new SyncedStorageService();
      const foods = await storage.loadCustomFoods();
      setCustomFoods(foods);
    } catch (error) {
      console.error('Failed to load custom foods:', error);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    async function loadCustomFoods() {
      try {
        const storage = new SyncedStorageService();
        const foods = await storage.loadCustomFoods();
        if (!cancelled) setCustomFoods(foods);
      } catch (error) {
        console.error('Failed to load custom foods:', error);
      }
    }

    void loadCustomFoods();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const resetCustomForm = () => {
    const empty = emptyCustomForm();
    setEditingId(null);
    setCustomName(empty.name);
    setCustomBrand(empty.brand);
    setCustomServingSize(empty.servingSize);
    setCustomServingUnit(empty.servingUnit);
    setCustomCalories(empty.calories);
    setCustomProtein(empty.protein);
    setCustomCarbs(empty.carbs);
    setCustomFat(empty.fat);
    setCustomError(null);
  };

  const startEditingCustomFood = (food: FoodItem) => {
    setEditingId(food.id);
    setCustomName(food.name);
    setCustomBrand(food.brand ?? '');
    setCustomServingSize(String(food.servingSize));
    setCustomServingUnit(toServingUnit(food.servingUnit));
    setCustomCalories(String(food.nutritionalInfo.calories));
    setCustomProtein(String(food.nutritionalInfo.protein));
    setCustomCarbs(String(food.nutritionalInfo.carbohydrates));
    setCustomFat(String(food.nutritionalInfo.fat));
    setCustomError(null);
    setActiveTab('custom');
  };

  const applyPreferredUnit = (food: FoodItem) => {
    const originalUnit = toServingUnit(food.servingUnit);
    const preferences = getUserPreferredUnits();
    let preferredUnit = originalUnit;

    if (isWeightUnit(originalUnit) && isWeightUnit(preferences.weight)) {
      preferredUnit = preferences.weight;
    } else if (isVolumeUnit(originalUnit) && isVolumeUnit(preferences.volume)) {
      preferredUnit = preferences.volume;
    }

    if (preferredUnit !== originalUnit) {
      setServingUnit(preferredUnit);
      setServingSize(Math.round(convertUnits(food.servingSize, originalUnit, preferredUnit) * 100) / 100);
    } else {
      setServingUnit(originalUnit);
      setServingSize(food.servingSize);
    }
  };

  const handleFoodSelect = (food: FoodItem) => {
    setSelectedFood(food);
    setLookupError(null);
    applyPreferredUnit(food);
  };

  const handleScanSuccess = async (barcode: string) => {
    setIsScannerActive(false);
    setIsLookingUp(true);
    setLookupError(null);

    try {
      const foodService = new FoodDatabaseServiceImpl();
      const food = await foodService.searchByBarcode(barcode);
      if (food) {
        handleFoodSelect(food);
        setActiveTab('search');
      } else {
        setLookupError(`No food found for barcode: ${barcode}. Try searching manually.`);
      }
    } catch (error) {
      console.error('Error looking up barcode:', error);
      setLookupError(`Failed to look up barcode: ${barcode}. Try searching manually.`);
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleScanError = (error: string) => {
    console.error('Scan error:', error);
    setLookupError(error);
  };

  const handleAddFood = () => {
    if (selectedFood) {
      let adjustedServingSize: number;
      
      if (servingUnit === 'serving') {
        adjustedServingSize = servingSize * selectedFood.servingSize;
      } else if (servingUnit === selectedFood.servingUnit) {
        adjustedServingSize = servingSize;
      } else {
        adjustedServingSize = convertUnits(servingSize, servingUnit, toServingUnit(selectedFood.servingUnit));
      }

      const scaledNutrition = nutritionCalculator.calculateNutritionForServing(
        selectedFood.nutritionalInfo,
        selectedFood.servingSize,
        adjustedServingSize
      );

      const foodToAdd = {
        ...selectedFood,
        servingSize: adjustedServingSize,
        servingUnit: selectedFood.servingUnit,
        nutritionalInfo: scaledNutrition,
      };
      
      onFoodSelect(foodToAdd);
      onClose();
    }
  };

  const handleSaveCustomFood = async () => {
    const draft: FoodItem = {
      id: editingId || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      name: customName,
      brand: customBrand || undefined,
      servingSize: parseFloat(customServingSize),
      servingUnit: customServingUnit,
      nutritionalInfo: {
        calories: parseFloat(customCalories),
        protein: parseFloat(customProtein),
        carbohydrates: parseFloat(customCarbs),
        fat: parseFloat(customFat),
      },
      isCustom: true,
      categories: ['Custom'],
    };

    const validation = validateCustomFood(draft);
    if (!validation.isValid) {
      setCustomError(validation.errors);
      return;
    }

    try {
      const storage = new SyncedStorageService();
      const saved = await storage.saveCustomFood(draft);
      setCustomError(null);
      resetCustomForm();
      await refreshCustomFoods();
      onCustomFoodsChange?.();
      setActiveTab('custom');
    } catch (error) {
      setCustomError([error instanceof Error ? error.message : 'Failed to save custom food']);
    }
  };

  const handleDeleteCustomFood = async (foodId: string) => {
    try {
      const storage = new SyncedStorageService();
      await storage.deleteCustomFood(foodId);
      if (editingId === foodId) resetCustomForm();
      if (selectedFood?.id === foodId) setSelectedFood(null);
      await refreshCustomFoods();
      onCustomFoodsChange?.();
    } catch (error) {
      setCustomError([error instanceof Error ? error.message : 'Failed to delete custom food']);
    }
  };

  const handleUnitChange = (newUnit: ServingUnit) => {
    if (selectedFood && servingUnit !== newUnit) {
      let convertedSize: number;
      
      if (newUnit === 'serving') {
        convertedSize = servingUnit === selectedFood.servingUnit 
          ? servingSize / selectedFood.servingSize 
          : 1;
      } else if (servingUnit === 'serving') {
        convertedSize = servingSize * selectedFood.servingSize;
        if (newUnit !== selectedFood.servingUnit) {
          convertedSize = convertUnits(convertedSize, toServingUnit(selectedFood.servingUnit), newUnit);
        }
      } else {
        convertedSize = convertUnits(servingSize, servingUnit, newUnit);
      }
      
      setServingSize(Math.round(convertedSize * 100) / 100);
      setServingUnit(newUnit);
    }
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab as 'search' | 'scanner' | 'custom');
    if (tab === 'scanner') {
      setIsScannerActive(true);
    } else {
      setIsScannerActive(false);
    }
  };

  const getAdjustedNutrition = () => {
    if (!selectedFood) return null;
    
    let adjustedServingSize: number;
    
    if (servingUnit === 'serving') {
      adjustedServingSize = servingSize * selectedFood.servingSize;
    } else if (servingUnit === selectedFood.servingUnit) {
      adjustedServingSize = servingSize;
    } else {
      adjustedServingSize = convertUnits(servingSize, servingUnit, toServingUnit(selectedFood.servingUnit));
    }
    
    const ratio = adjustedServingSize / selectedFood.servingSize;
    return {
      calories: Math.round(selectedFood.nutritionalInfo.calories * ratio),
      protein: (selectedFood.nutritionalInfo.protein * ratio).toFixed(1),
      carbohydrates: (selectedFood.nutritionalInfo.carbohydrates * ratio).toFixed(1),
      fat: (selectedFood.nutritionalInfo.fat * ratio).toFixed(1),
    };
  };

  const adjustedNutrition = getAdjustedNutrition();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="flex max-h-[90vh] max-w-4xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Plus className="h-5 w-5" />
            Add Food Item
          </DialogTitle>
          <DialogDescription>
            Search for food items, scan a barcode, or save a custom food
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <Tabs value={activeTab} onValueChange={handleTabChange} className="flex flex-col">
            <TabsList className="mb-4 grid h-auto w-full grid-cols-3">
              <TabsTrigger value="search" className="flex items-center gap-1 px-1 text-xs sm:gap-2 sm:px-3 sm:text-sm">
                <Search className="h-4 w-4" />
                Search Food
              </TabsTrigger>
              <TabsTrigger value="scanner" className="flex items-center gap-1 px-1 text-xs sm:gap-2 sm:px-3 sm:text-sm">
                <Scan className="h-4 w-4" />
                Scan Barcode
              </TabsTrigger>
              <TabsTrigger value="custom" className="flex items-center gap-1 px-1 text-xs sm:gap-2 sm:px-3 sm:text-sm">
                <Plus className="h-4 w-4" />
                Custom Food
              </TabsTrigger>
            </TabsList>

            {(lookupError || isLookingUp) && (
              <p className="mb-3 text-sm text-[var(--danger)]">
                {isLookingUp ? 'Looking up barcode…' : lookupError}
              </p>
            )}

            <div>
              <TabsContent value="search" className="mt-0 h-full">
                <div className="h-full">
                  <FoodSearch
                    onFoodSelect={handleFoodSelect}
                    placeholder="Search for food items..."
                  />
                </div>
              </TabsContent>

              <TabsContent value="scanner" className="mt-0 h-full">
                <div className="h-full">
                  <BarcodeScanner
                    onScanSuccess={handleScanSuccess}
                    onScanError={handleScanError}
                    isActive={isScannerActive}
                  />
                </div>
              </TabsContent>

              <TabsContent value="custom" className="mt-0 h-full">
                <div className="space-y-6">
                  <div>
                    <h3 className="mb-3 text-sm font-semibold text-[var(--text)]">
                      {editingId ? 'Edit custom food' : 'New custom food'}
                    </h3>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <Label htmlFor="custom-food-name" className="label">Name</Label>
                        <Input id="custom-food-name" value={customName} onChange={(e) => setCustomName(e.target.value)} />
                      </div>
                      <div>
                        <Label htmlFor="custom-food-brand" className="label">Brand (optional)</Label>
                        <Input id="custom-food-brand" value={customBrand} onChange={(e) => setCustomBrand(e.target.value)} />
                      </div>
                      <div>
                        <Label htmlFor="custom-serving-size" className="label">Serving size</Label>
                        <Input id="custom-serving-size" type="number" min="0.1" step="0.1" value={customServingSize} onChange={(e) => setCustomServingSize(e.target.value)} />
                      </div>
                      <div>
                        <Label htmlFor="custom-serving-unit" className="label">Serving unit</Label>
                        <UnitSelector
                          currentUnit={customServingUnit}
                          onUnitChange={setCustomServingUnit}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <Label htmlFor="custom-calories" className="label">Calories</Label>
                        <Input id="custom-calories" type="number" min="0" value={customCalories} onChange={(e) => setCustomCalories(e.target.value)} />
                      </div>
                      <div>
                        <Label htmlFor="custom-protein" className="label">Protein (g)</Label>
                        <Input id="custom-protein" type="number" min="0" value={customProtein} onChange={(e) => setCustomProtein(e.target.value)} />
                      </div>
                      <div>
                        <Label htmlFor="custom-carbs" className="label">Carbohydrates (g)</Label>
                        <Input id="custom-carbs" type="number" min="0" value={customCarbs} onChange={(e) => setCustomCarbs(e.target.value)} />
                      </div>
                      <div>
                        <Label htmlFor="custom-fat" className="label">Fat (g)</Label>
                        <Input id="custom-fat" type="number" min="0" value={customFat} onChange={(e) => setCustomFat(e.target.value)} />
                      </div>
                    </div>
                    {customError && (
                      <ul className="mt-3 list-disc pl-5 text-sm text-[var(--danger)]">
                        {customError.map((message) => (
                          <li key={message}>{message}</li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button type="button" onClick={() => void handleSaveCustomFood()}>
                        {editingId ? 'Update custom food' : 'Save custom food'}
                      </Button>
                      {editingId && (
                        <Button type="button" variant="outline" onClick={resetCustomForm}>
                          Cancel edit
                        </Button>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-3 text-sm font-semibold text-[var(--text)]">Saved custom foods</h3>
                    <CustomFoodList
                      foods={customFoods}
                      onEdit={startEditingCustomFood}
                      onDelete={(foodId) => void handleDeleteCustomFood(foodId)}
                      onSelect={(food) => {
                        handleFoodSelect(food);
                        setActiveTab('search');
                      }}
                    />
                  </div>
                </div>
              </TabsContent>
            </div>
          </Tabs>

        {selectedFood && activeTab !== 'custom' && (
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <div className="space-y-4">
              <div className="mb-2 flex items-center gap-2">
                <Calculator className="h-4 w-4" />
                <h3 className="text-lg font-semibold">Selected Food</h3>
              </div>
              
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-4">
                  <div className="rounded-[8px] border border-[var(--border)] p-4">
                    <div className="space-y-2">
                      <h4 className="text-lg font-semibold">{selectedFood.name}</h4>
                      {selectedFood.brand && (
                        <p className="text-sm text-[var(--muted)]">{selectedFood.brand}</p>
                      )}
                      <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
                        <span>Original serving:</span>
                        <span className="font-medium text-[var(--text)]">
                          {selectedFood.servingSize} {selectedFood.servingUnit}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="serving-size">Adjust Serving Size</Label>
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        id="serving-size"
                        type="number"
                        value={servingSize}
                        onChange={(e) => setServingSize(parseFloat(e.target.value) || 0)}
                        className="w-32"
                        min="0.1"
                        step="0.1"
                      />
                      <UnitSelector
                        currentUnit={servingUnit}
                        onUnitChange={handleUnitChange}
                        compatibleUnits={getCompatibleUnits(toServingUnit(selectedFood.servingUnit))}
                        className="w-32"
                      />
                    </div>
                    <p className="text-xs text-[var(--muted)]">
                      Original: {selectedFood.servingSize} {formatUnit(selectedFood.servingSize, toServingUnit(selectedFood.servingUnit))}
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="rounded-[8px] border border-[var(--border)] p-4">
                    <h5 className="mb-3 font-semibold">Nutritional Information</h5>
                    {adjustedNutrition && (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-center">
                          <div className="text-2xl font-semibold text-[var(--text)]">
                            {adjustedNutrition.calories}
                          </div>
                          <div className="text-xs text-[var(--muted)]">calories</div>
                        </div>
                        <div className="rounded-[8px] border border-[var(--border)] p-3 text-center">
                          <div className="text-lg font-semibold">
                            {adjustedNutrition.protein}g
                          </div>
                          <div className="text-xs text-[var(--muted)]">protein</div>
                        </div>
                        <div className="rounded-[8px] border border-[var(--border)] p-3 text-center">
                          <div className="text-lg font-semibold">
                            {adjustedNutrition.carbohydrates}g
                          </div>
                          <div className="text-xs text-[var(--muted)]">carbs</div>
                        </div>
                        <div className="rounded-[8px] border border-[var(--border)] p-3 text-center">
                          <div className="text-lg font-semibold">
                            {adjustedNutrition.fat}g
                          </div>
                          <div className="text-xs text-[var(--muted)]">fat</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        </div>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleAddFood}
            disabled={!selectedFood || servingSize <= 0}
            className="flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Add to Log
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
