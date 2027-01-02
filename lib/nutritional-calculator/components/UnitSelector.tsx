/**
 * Unit Selector Component
 * Allows users to choose their preferred measurement units
 */

import React, { useEffect, useState } from 'react';
import { 
  ServingUnit, 
  WeightUnit, 
  VolumeUnit,
  unitCategories,
  unitLabels,
  getUserPreferredUnits,
  saveUserPreferredUnits,
  getSystemDefaults
} from '../utils/units';

interface UnitSelectorProps {
  currentUnit: ServingUnit;
  onUnitChange: (unit: ServingUnit) => void;
  compatibleUnits?: ServingUnit[];
  className?: string;
}

export function UnitSelector({ 
  currentUnit, 
  onUnitChange, 
  compatibleUnits,
  className = '' 
}: UnitSelectorProps) {
  const availableUnits = compatibleUnits || [
    ...unitCategories.weight,
    ...unitCategories.volume,
    ...unitCategories.count
  ];

  return (
    <select
      value={currentUnit}
      onChange={(e) => onUnitChange(e.target.value as ServingUnit)}
      className={`field ${className}`}
    >
      {availableUnits.map(unit => (
        <option key={unit} value={unit}>
          {unitLabels[unit] || unit}
        </option>
      ))}
    </select>
  );
}

interface UnitPreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave?: (preferences: ReturnType<typeof getUserPreferredUnits>) => void;
}

export function UnitPreferencesModal({ isOpen, onClose, onSave }: UnitPreferencesModalProps) {
  const [preferences, setPreferences] = useState(() => getUserPreferredUnits());

  const handleSystemChange = (system: 'metric' | 'imperial') => {
    const defaults = getSystemDefaults(system);
    const newPreferences = {
      ...defaults,
      system
    };
    setPreferences(newPreferences);
  };

  const handleSave = () => {
    saveUserPreferredUnits(preferences);
    onSave?.(preferences);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div 
        className="overlay fixed inset-0"
        onClick={onClose}
      />
      
      <div className="flex min-h-full items-end justify-center p-4 sm:items-center">
        <div
          className="surface relative w-full max-w-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unit-preferences-title"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] p-4 sm:p-6">
            <h2 id="unit-preferences-title" className="text-lg font-semibold text-[var(--text)]">
              Unit Preferences
            </h2>
            <button
              onClick={onClose}
              className="icon-button size-9"
              aria-label="Close unit preferences"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="space-y-6 p-4 sm:p-6">
            <div>
              <label className="label">
                Measurement System
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleSystemChange('metric')}
                  className={`rounded-[8px] border p-3 text-left ${
                    preferences.system === 'metric'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                      : 'border-[var(--border)] text-[var(--text)]'
                  }`}
                >
                  <div className="font-semibold">Metric</div>
                  <div className="text-sm text-[var(--muted)]">grams, ml</div>
                </button>
                <button
                  onClick={() => handleSystemChange('imperial')}
                  className={`rounded-[8px] border p-3 text-left ${
                    preferences.system === 'imperial'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                      : 'border-[var(--border)] text-[var(--text)]'
                  }`}
                >
                  <div className="font-semibold">Imperial</div>
                  <div className="text-sm text-[var(--muted)]">oz, fl oz</div>
                </button>
              </div>
            </div>

            <div>
              <label className="label">
                Default Weight Unit
              </label>
              <select
                value={preferences.weight}
                onChange={(e) => setPreferences(prev => ({ ...prev, weight: e.target.value as WeightUnit }))}
                className="field"
              >
                {unitCategories.weight.map(unit => (
                  <option key={unit} value={unit}>
                    {unitLabels[unit]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">
                Default Volume Unit
              </label>
              <select
                value={preferences.volume}
                onChange={(e) => setPreferences(prev => ({ ...prev, volume: e.target.value as VolumeUnit }))}
                className="field"
              >
                {unitCategories.volume.map(unit => (
                  <option key={unit} value={unit}>
                    {unitLabels[unit]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border)] p-4 sm:p-6">
            <button
              onClick={onClose}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="btn-primary"
            >
              Save Preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
