/**
 * Food Log Component
 * Displays daily food entries with editing and deletion capabilities
 * 
 * Requirements covered:
 * - 3.1: Record food items with serving size and timestamp
 * - 3.2: Display logged items organized by date with timestamps
 * - 3.3: Allow modification of serving size and removal of entries
 * - 3.5: Maintain separate food logs for each day
 */

import React, { useState, useMemo } from 'react';
import { FoodLogProps, LogEntry } from '../types';
import { NutritionCalculatorServiceImpl } from '../services/nutrition-calculator.service';
import { UnitSelector } from './UnitSelector';
import { Trash2, Edit3, Check, X } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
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

export function FoodLog({ entries, onEntryUpdate, onEntryDelete }: FoodLogProps) {
  const [editingEntry, setEditingEntry] = useState<string | null>(null);
  const [editingServingSize, setEditingServingSize] = useState<number>(0);
  const [editingServingUnit, setEditingServingUnit] = useState<ServingUnit>('g');
  const [servingError, setServingError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; entryId: string; foodName: string }>({
    isOpen: false,
    entryId: '',
    foodName: ''
  });

  const sortedEntries = useMemo(() => {
    return [...entries].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [entries]);

  const groupedEntries = useMemo(() => {
    const groups = {
      breakfast: [] as LogEntry[],
      lunch: [] as LogEntry[],
      dinner: [] as LogEntry[],
      snacks: [] as LogEntry[]
    };

    sortedEntries.forEach(entry => {
      const hour = new Date(entry.timestamp).getHours();
      if (hour >= 5 && hour < 11) {
        groups.breakfast.push(entry);
      } else if (hour >= 11 && hour < 16) {
        groups.lunch.push(entry);
      } else if (hour >= 16 && hour < 22) {
        groups.dinner.push(entry);
      } else {
        groups.snacks.push(entry);
      }
    });

    return groups;
  }, [sortedEntries]);

  const startEditingServing = (entry: LogEntry) => {
    setEditingEntry(entry.id);
    setEditingServingSize(entry.servingSize);
    setEditingServingUnit(toServingUnit(entry.servingUnit));
    setServingError(null);
  };

  const saveServingSize = (entry: LogEntry) => {
    if (editingServingSize <= 0) {
      setServingError('Serving size must be greater than 0');
      return;
    }

    let adjustedServingSize: number;
    
    if (editingServingUnit === 'serving') {
      adjustedServingSize = editingServingSize * entry.foodItem.servingSize;
    } else if (editingServingUnit === entry.servingUnit) {
      adjustedServingSize = editingServingSize;
    } else {
      adjustedServingSize = convertUnits(editingServingSize, editingServingUnit, toServingUnit(entry.servingUnit));
    }

    const newNutritionalValues = nutritionCalculator.calculateNutritionForServing(
      entry.foodItem.nutritionalInfo,
      entry.foodItem.servingSize,
      adjustedServingSize
    );

    const updatedEntry: LogEntry = {
      ...entry,
      servingSize: adjustedServingSize,
      nutritionalValues: newNutritionalValues
    };

    onEntryUpdate(updatedEntry);
    setEditingEntry(null);
    setEditingServingSize(0);
    setEditingServingUnit('g');
    setServingError(null);
  };

  const cancelEditingServing = () => {
    setEditingEntry(null);
    setEditingServingSize(0);
    setEditingServingUnit('g');
    setServingError(null);
  };

  const handleEditingUnitChange = (newUnit: ServingUnit) => {
    if (editingServingUnit !== newUnit) {
      const currentEntry = entries.find(e => e.id === editingEntry);
      if (!currentEntry) return;
      
      let convertedSize: number;
      
      if (newUnit === 'serving') {
        convertedSize = editingServingUnit === currentEntry.servingUnit 
          ? editingServingSize / currentEntry.foodItem.servingSize 
          : 1;
      } else if (editingServingUnit === 'serving') {
        convertedSize = editingServingSize * currentEntry.foodItem.servingSize;
        if (newUnit !== currentEntry.servingUnit) {
          convertedSize = convertUnits(convertedSize, toServingUnit(currentEntry.servingUnit), newUnit);
        }
      } else {
        convertedSize = convertUnits(editingServingSize, editingServingUnit, newUnit);
      }
      
      setEditingServingSize(Math.round(convertedSize * 100) / 100);
      setEditingServingUnit(newUnit);
    }
  };

  const handleDeleteEntry = (entryId: string, foodName: string) => {
    setDeleteConfirm({
      isOpen: true,
      entryId,
      foodName
    });
  };

  const confirmDelete = () => {
    onEntryDelete(deleteConfirm.entryId);
    setDeleteConfirm({ isOpen: false, entryId: '', foodName: '' });
  };

  const cancelDelete = () => {
    setDeleteConfirm({ isOpen: false, entryId: '', foodName: '' });
  };

  const formatTime = (timestamp: Date) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const formatNutritionalValue = (value: number, unit: string) => {
    return `${Math.round(value * 10) / 10}${unit}`;
  };

  const formatServingForDisplay = (entry: LogEntry) => {
    const storedUnit = toServingUnit(entry.servingUnit);
    const preferences = getUserPreferredUnits();
    let displayUnit = storedUnit;

    if (isWeightUnit(storedUnit)) {
      displayUnit = preferences.weight;
    } else if (isVolumeUnit(storedUnit)) {
      displayUnit = preferences.volume;
    }

    const displaySize = displayUnit === storedUnit
      ? entry.servingSize
      : convertUnits(entry.servingSize, storedUnit, displayUnit);

    return `${Math.round(displaySize * 100) / 100} ${formatUnit(displaySize, displayUnit)}`;
  };

  const renderEntryGroup = (title: string, groupEntries: LogEntry[]) => {
    if (groupEntries.length === 0) return null;

    return (
      <div className="mb-6" key={title}>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
          {title}
        </h3>
        <div className="space-y-3">
          {groupEntries.map(entry => renderEntry(entry))}
        </div>
      </div>
    );
  };

  const renderEntry = (entry: LogEntry) => {
    const isEditing = editingEntry === entry.id;
    const nutrition = entry.nutritionalValues;

    return (
      <div key={entry.id} className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h4 className="truncate text-base font-semibold text-[var(--text)]">{entry.foodItem.name}</h4>
            {entry.foodItem.brand && (
              <span className="mt-1 block truncate text-sm text-[var(--muted)]">{entry.foodItem.brand}</span>
            )}
            <span className="mt-1 block text-xs text-[var(--muted)]">{formatTime(entry.timestamp)}</span>
          </div>
          <div className="flex items-center gap-1">
            {!isEditing ? (
              <>
                <button
                  onClick={() => startEditingServing(entry)}
                  className="icon-button size-9"
                  title="Edit serving size"
                  aria-label="Edit serving size"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDeleteEntry(entry.id, entry.foodItem.name)}
                  className="icon-button size-9"
                  title="Remove from log"
                  aria-label="Remove from log"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => saveServingSize(entry)}
                  className="icon-button size-9"
                  title="Save changes"
                  aria-label="Save changes"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  onClick={cancelEditingServing}
                  className="icon-button size-9"
                  title="Cancel editing"
                  aria-label="Cancel editing"
                >
                  <X className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mb-3">
          {!isEditing ? (
            <span className="text-sm font-medium text-[var(--text)]">
              Serving: {formatServingForDisplay(entry)}
            </span>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-[var(--muted)]">Serving:</span>
                <input
                  type="number"
                  value={editingServingSize}
                  onChange={(e) => {
                    setEditingServingSize(parseFloat(e.target.value) || 0);
                    setServingError(null);
                  }}
                  min="0.1"
                  step="0.1"
                  aria-invalid={Boolean(servingError)}
                  aria-describedby={servingError ? `serving-error-${entry.id}` : undefined}
                  className="field w-20"
                />
                <UnitSelector
                  currentUnit={editingServingUnit}
                  onUnitChange={handleEditingUnitChange}
                  compatibleUnits={getCompatibleUnits(toServingUnit(entry.servingUnit))}
                  className="text-sm"
                />
              </div>
              {servingError && (
                <p id={`serving-error-${entry.id}`} role="alert" className="text-sm text-[var(--danger)]">
                  {servingError}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--border)] md:grid-cols-4">
          <div className="bg-[var(--surface-2)] p-3 text-center">
            <div className="text-lg font-semibold text-[var(--text)]">
              {formatNutritionalValue(nutrition.calories, '')}
            </div>
            <div className="text-xs text-[var(--muted)]">calories</div>
          </div>
          <div className="bg-[var(--surface-2)] p-3 text-center">
            <div className="text-lg font-semibold text-[var(--text)]">
              {formatNutritionalValue(nutrition.protein, '')}g
            </div>
            <div className="text-xs text-[var(--muted)]">protein</div>
          </div>
          <div className="bg-[var(--surface-2)] p-3 text-center">
            <div className="text-lg font-semibold text-[var(--text)]">
              {formatNutritionalValue(nutrition.carbohydrates, '')}g
            </div>
            <div className="text-xs text-[var(--muted)]">carbs</div>
          </div>
          <div className="bg-[var(--surface-2)] p-3 text-center">
            <div className="text-lg font-semibold text-[var(--text)]">
              {formatNutritionalValue(nutrition.fat, '')}g
            </div>
            <div className="text-xs text-[var(--muted)]">fat</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        {entries.length === 0 ? (
          <div className="rounded-[8px] border border-dashed border-[var(--border)] px-4 py-12 text-center">
            <p className="mb-2 text-base font-semibold text-[var(--text)]">No food entries for this day.</p>
            <p className="text-sm text-[var(--muted)]">Start by adding some food items to track your nutrition!</p>
          </div>
        ) : (
          <div className="space-y-6">
            {renderEntryGroup('Breakfast', groupedEntries.breakfast)}
            {renderEntryGroup('Lunch', groupedEntries.lunch)}
            {renderEntryGroup('Dinner', groupedEntries.dinner)}
            {renderEntryGroup('Snacks', groupedEntries.snacks)}
          </div>
        )}
      </div>

      {entries.length > 0 && (
        <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <h3 className="mb-3 text-sm font-semibold text-[var(--text)]">Daily Summary</h3>
          <div className="flex flex-wrap gap-6">
            <div>
              <div className="text-2xl font-semibold text-[var(--text)]">
                {entries.length}
              </div>
              <div className="text-sm text-[var(--muted)]">Total Entries</div>
            </div>
            <div>
              <div className="text-2xl font-semibold text-[var(--text)]">
                {formatNutritionalValue(
                  entries.reduce((sum, entry) => sum + entry.nutritionalValues.calories, 0),
                  ''
                )}
              </div>
              <div className="text-sm text-[var(--muted)]">Total Calories</div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={cancelDelete}
        onConfirm={confirmDelete}
        title="Remove Food Item"
        description={`Are you sure you want to remove "${deleteConfirm.foodName}" from your food log? This action cannot be undone.`}
        confirmText="Remove"
        cancelText="Cancel"
        variant="destructive"
      />
    </div>
  );
}
