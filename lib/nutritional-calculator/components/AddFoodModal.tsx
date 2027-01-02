/**
 * Add Food Modal Component
 * Enhanced modal for adding food items with barcode scanner and search integration
 * Requirements: 1.5, 2.2, 3.1
 */

import React, { useState } from 'react';
import { FoodItem } from '../types';
import { BarcodeScanner } from './BarcodeScanner';
import { FoodSearch } from './FoodSearch';
import { UnitSelector } from './UnitSelector';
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
}

export function AddFoodModal({ isOpen, onClose, onFoodSelect, initialTab = 'search' }: AddFoodModalProps) {
  const [activeTab, setActiveTab] = useState<'search' | 'scanner' | 'custom'>(initialTab);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [servingSize, setServingSize] = useState<number>(0);
  const [servingUnit, setServingUnit] = useState<ServingUnit>('g');
  const [isScannerActive, setIsScannerActive] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [customServingSize, setCustomServingSize] = useState('100');
  const [customServingUnit, setCustomServingUnit] = useState<ServingUnit>('g');
  const [customCalories, setCustomCalories] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customError, setCustomError] = useState<string[] | null>(null);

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

  // Handle food selection from search or scanner
  const handleFoodSelect = (food: FoodItem) => {
    setSelectedFood(food);
    setLookupError(null);
    applyPreferredUnit(food);
  };

  // Handle barcode scan success using the same lookup path as the main scanner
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

  // Handle barcode scan error
  const handleScanError = (error: string) => {
    console.error('Scan error:', error);
    setLookupError(error);
  };

  // Handle adding food to log
  const handleAddFood = () => {
    if (selectedFood) {
      // Calculate the actual serving size in the original unit
      let adjustedServingSize: number;
      
      if (servingUnit === 'serving') {
        // If unit is 'serving', multiply by original serving size
        adjustedServingSize = servingSize * selectedFood.servingSize;
      } else if (servingUnit === selectedFood.servingUnit) {
        // Same unit as original
        adjustedServingSize = servingSize;
      } else {
        // Convert serving size to original unit
        adjustedServingSize = convertUnits(servingSize, servingUnit, toServingUnit(selectedFood.servingUnit));
      }

      const scaledNutrition = nutritionCalculator.calculateNutritionForServing(
        selectedFood.nutritionalInfo,
        selectedFood.servingSize,
        adjustedServingSize
      );

      // Keep original serving metadata on the food item, but pass scaled
      // nutrition and the chosen serving so the log entry matches the preview.
      const foodToAdd = {
        ...selectedFood,
        servingSize: adjustedServingSize,
        servingUnit: selectedFood.servingUnit, // Keep original unit for calculations
        nutritionalInfo: scaledNutrition,
      };
      
      onFoodSelect(foodToAdd);
      onClose();
    }
  };

  const handleSaveCustomFood = async () => {
    const draft: FoodItem = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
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
      handleFoodSelect(saved);
      setCustomError(null);
      setActiveTab('search');
    } catch (error) {
      setCustomError([error instanceof Error ? error.message : 'Failed to save custom food']);
    }
  };

  // Handle unit change
  const handleUnitChange = (newUnit: ServingUnit) => {
    if (selectedFood && servingUnit !== newUnit) {
      let convertedSize: number;
      
      if (newUnit === 'serving') {
        // Converting to serving: 1 serving = original serving size
        convertedSize = servingUnit === selectedFood.servingUnit 
          ? servingSize / selectedFood.servingSize 
          : 1; // Default to 1 serving if converting from a different unit type
      } else if (servingUnit === 'serving') {
        // Converting from serving: multiply by original serving size
        convertedSize = servingSize * selectedFood.servingSize;
        // If the target unit is different from the original, convert it
        if (newUnit !== selectedFood.servingUnit) {
          convertedSize = convertUnits(convertedSize, toServingUnit(selectedFood.servingUnit), newUnit);
        }
      } else {
        // Regular unit conversion
        convertedSize = convertUnits(servingSize, servingUnit, newUnit);
      }
      
      setServingSize(Math.round(convertedSize * 100) / 100); // Round to 2 decimal places
      setServingUnit(newUnit);
    }
  };

  // Handle tab change
  const handleTabChange = (tab: string) => {
    setActiveTab(tab as 'search' | 'scanner' | 'custom');
    if (tab === 'scanner') {
      setIsScannerActive(true);
    } else {
      setIsScannerActive(false);
    }
  };

  // Calculate adjusted nutritional values
  const getAdjustedNutrition = () => {
    if (!selectedFood) return null;
    
    // Calculate the actual serving size in the original unit
    let adjustedServingSize: number;
    
    if (servingUnit === 'serving') {
      // If unit is 'serving', multiply by original serving size
      adjustedServingSize = servingSize * selectedFood.servingSize;
    } else if (servingUnit === selectedFood.servingUnit) {
      // Same unit as original
      adjustedServingSize = servingSize;
    } else {
      // Convert current serving size back to original unit for calculation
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
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Plus className="h-5 w-5" />
            Add Food Item
          </DialogTitle>
          <DialogDescription>
            Search for food items, scan a barcode, or save a custom food
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto">
          <Tabs value={activeTab} onValueChange={handleTabChange} className="h-full flex flex-col">
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="search" className="flex items-center gap-2">
                <Search className="h-4 w-4" />
                Search Food
              </TabsTrigger>
              <TabsTrigger value="scanner" className="flex items-center gap-2">
                <Scan className="h-4 w-4" />
                Scan Barcode
              </TabsTrigger>
              <TabsTrigger value="custom" className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Custom Food
              </TabsTrigger>
            </TabsList>

            {(lookupError || isLookingUp) && (
              <p className="mb-3 text-sm text-red-600 dark:text-red-400">
                {isLookingUp ? 'Looking up barcode…' : lookupError}
              </p>
            )}

            <div className="flex-1 min-h-0">
              <TabsContent value="search" className="h-full mt-0">
                <div className="h-full">
                  <FoodSearch
                    onFoodSelect={handleFoodSelect}
                    placeholder="Search for food items..."
                  />
                </div>
              </TabsContent>

              <TabsContent value="scanner" className="h-full mt-0">
                <div className="h-full">
                  <BarcodeScanner
                    onScanSuccess={handleScanSuccess}
                    onScanError={handleScanError}
                    isActive={isScannerActive}
                  />
                </div>
              </TabsContent>

              <TabsContent value="custom" className="h-full mt-0">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="custom-food-name">Name</Label>
                    <Input id="custom-food-name" value={customName} onChange={(e) => setCustomName(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-food-brand">Brand (optional)</Label>
                    <Input id="custom-food-brand" value={customBrand} onChange={(e) => setCustomBrand(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-serving-size">Serving size</Label>
                    <Input id="custom-serving-size" type="number" min="0.1" step="0.1" value={customServingSize} onChange={(e) => setCustomServingSize(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-serving-unit">Serving unit</Label>
                    <UnitSelector
                      currentUnit={customServingUnit}
                      onUnitChange={setCustomServingUnit}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-calories">Calories</Label>
                    <Input id="custom-calories" type="number" min="0" value={customCalories} onChange={(e) => setCustomCalories(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-protein">Protein (g)</Label>
                    <Input id="custom-protein" type="number" min="0" value={customProtein} onChange={(e) => setCustomProtein(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-carbs">Carbohydrates (g)</Label>
                    <Input id="custom-carbs" type="number" min="0" value={customCarbs} onChange={(e) => setCustomCarbs(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-fat">Fat (g)</Label>
                    <Input id="custom-fat" type="number" min="0" value={customFat} onChange={(e) => setCustomFat(e.target.value)} />
                  </div>
                </div>
                {customError && (
                  <ul className="mt-3 list-disc pl-5 text-sm text-red-600 dark:text-red-400">
                    {customError.map((message) => (
                      <li key={message}>{message}</li>
                    ))}
                  </ul>
                )}
                <Button type="button" className="mt-4" onClick={() => void handleSaveCustomFood()}>
                  Save custom food
                </Button>
              </TabsContent>
            </div>
          </Tabs>
        </div>

        {/* Selected Food Preview */}
        {selectedFood && (
          <div className="border-t pt-6 mt-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <Calculator className="h-4 w-4" />
                <h3 className="text-lg font-semibold">Selected Food</h3>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Food Info */}
                <div className="space-y-4">
                  <div className="p-4 rounded-lg border bg-card">
                    <div className="space-y-2">
                      <h4 className="font-semibold text-lg">{selectedFood.name}</h4>
                      {selectedFood.brand && (
                        <p className="text-sm text-gray-600 dark:text-gray-400">{selectedFood.brand}</p>
                      )}
                      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <span>Original serving:</span>
                        <span className="font-medium">
                          {selectedFood.servingSize} {selectedFood.servingUnit}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Serving Size Input */}
                  <div className="space-y-2">
                    <Label htmlFor="serving-size">Adjust Serving Size</Label>
                    <div className="flex items-center gap-2">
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
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Original: {selectedFood.servingSize} {formatUnit(selectedFood.servingSize, toServingUnit(selectedFood.servingUnit))}
                    </p>
                  </div>
                </div>

                {/* Nutritional Info */}
                <div className="space-y-4">
                  <div className="p-4 rounded-lg border bg-card">
                    <h5 className="font-medium mb-3">Nutritional Information</h5>
                    {adjustedNutrition && (
                      <div className="grid grid-cols-2 gap-4">
                        <div className="text-center p-3 rounded-md bg-blue-50 dark:bg-blue-900/20">
                          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                            {adjustedNutrition.calories}
                          </div>
                          <div className="text-xs text-gray-600 dark:text-gray-400">calories</div>
                        </div>
                        <div className="text-center p-3 rounded-md bg-gray-100 dark:bg-gray-700">
                          <div className="text-lg font-semibold">
                            {adjustedNutrition.protein}g
                          </div>
                          <div className="text-xs text-gray-600 dark:text-gray-400">protein</div>
                        </div>
                        <div className="text-center p-3 rounded-md bg-gray-100 dark:bg-gray-700">
                          <div className="text-lg font-semibold">
                            {adjustedNutrition.carbohydrates}g
                          </div>
                          <div className="text-xs text-gray-600 dark:text-gray-400">carbs</div>
                        </div>
                        <div className="text-center p-3 rounded-md bg-gray-100 dark:bg-gray-700">
                          <div className="text-lg font-semibold">
                            {adjustedNutrition.fat}g
                          </div>
                          <div className="text-xs text-gray-600 dark:text-gray-400">fat</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="mt-6">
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
