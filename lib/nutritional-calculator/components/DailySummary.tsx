/**
 * Daily Summary Component
 * Displays nutritional progress and daily totals
 * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5
 */

import React, { useMemo } from 'react';
import { DailySummaryProps, NutritionalProgress } from '../types';
import { NutritionCalculatorServiceImpl } from '../services';

const nutritionService = new NutritionCalculatorServiceImpl();

function getProgressColor(percentage: number) {
  if (percentage < 50) return 'bg-[var(--danger)]';
  if (percentage < 80) return 'bg-amber-500';
  if (percentage <= 100) return 'bg-[var(--accent)]';
  return 'bg-orange-500';
}

function ProgressBar({ current, target, label, unit }: {
  current: number;
  target: number;
  label: string;
  unit: string;
}) {
  const rawPercentage = target > 0 ? (current / target) * 100 : 0;
  const percentage = Number.isFinite(rawPercentage) ? rawPercentage : 0;
  const displayedPercentage = Math.min(Math.max(percentage, 0), 100);
  const isExceeded = target >= 0 && current > target;

  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-[var(--text)]">{label}</span>
        <span className="text-sm font-semibold text-[var(--text)]">
          {Math.round(current)}{unit} / {target}{unit}
        </span>
      </div>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]"
        role="progressbar"
        aria-label={`${label} progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(displayedPercentage)}
      >
        <div
          className={`h-1.5 ${getProgressColor(percentage)}`}
          style={{ width: `${displayedPercentage}%` }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between gap-3">
        <span className="text-xs text-[var(--muted)]">
          {percentage.toFixed(1)}% of target
        </span>
        {isExceeded && (
          <span className="text-xs font-medium text-orange-500">
            +{Math.round(current - target)}{unit} over
          </span>
        )}
      </div>
    </div>
  );
}

export function DailySummary({ date, totalNutrition, targetValues }: DailySummaryProps) {
  const progress: NutritionalProgress | null = useMemo(() => {
    if (!targetValues) return null;
    
    try {
      return nutritionService.calculateProgressTowardsTargets(totalNutrition, targetValues);
    } catch (error) {
      console.error('Error calculating progress:', error);
      return null;
    }
  }, [totalNutrition, targetValues]);

  const formatDate = (value: Date) => {
    return value.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-[var(--text)]">
          {formatDate(date)}
        </h3>
        <p className="text-sm text-[var(--muted)]">Nutritional Summary</p>
      </div>

      <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-4">
        <div className="text-3xl font-semibold tracking-tight text-[var(--text)]">
          {Math.round(totalNutrition.calories)}
        </div>
        <div className="text-sm text-[var(--muted)]">calories consumed</div>
        {targetValues && (
          <div className="mt-1 text-xs text-[var(--muted)]">
            Target: {targetValues.calories} cal
          </div>
        )}
      </div>

      {progress && targetValues && (
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-[var(--text)]">Daily Progress</h4>
          
          <ProgressBar
            current={progress.calories.current}
            target={progress.calories.target}
            label="Calories"
            unit=""
          />
          
          <ProgressBar
            current={progress.protein.current}
            target={progress.protein.target}
            label="Protein"
            unit="g"
          />
          
          <ProgressBar
            current={progress.carbohydrates.current}
            target={progress.carbohydrates.target}
            label="Carbohydrates"
            unit="g"
          />
          
          <ProgressBar
            current={progress.fat.current}
            target={progress.fat.target}
            label="Fat"
            unit="g"
          />
        </div>
      )}

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-[var(--text)]">Macronutrients</h4>
        
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-[8px] border border-[var(--border)] p-3 text-center">
            <div className="text-lg font-semibold text-[var(--text)]">
              {totalNutrition.protein.toFixed(1)}g
            </div>
            <div className="text-xs text-[var(--muted)]">Protein</div>
          </div>
          
          <div className="rounded-[8px] border border-[var(--border)] p-3 text-center">
            <div className="text-lg font-semibold text-[var(--text)]">
              {totalNutrition.carbohydrates.toFixed(1)}g
            </div>
            <div className="text-xs text-[var(--muted)]">Carbs</div>
          </div>
          
          <div className="rounded-[8px] border border-[var(--border)] p-3 text-center">
            <div className="text-lg font-semibold text-[var(--text)]">
              {totalNutrition.fat.toFixed(1)}g
            </div>
            <div className="text-xs text-[var(--muted)]">Fat</div>
          </div>
        </div>
      </div>

      {(totalNutrition.fiber || totalNutrition.sugar || totalNutrition.sodium) && (
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-[var(--text)]">Other Nutrients</h4>
          
          <div className="space-y-2">
            {totalNutrition.fiber && (
              <div className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2">
                <span className="text-sm text-[var(--muted)]">Fiber</span>
                <span className="text-sm font-medium text-[var(--text)]">
                  {totalNutrition.fiber.toFixed(1)}g
                </span>
              </div>
            )}
            
            {totalNutrition.sugar && (
              <div className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2">
                <span className="text-sm text-[var(--muted)]">Sugar</span>
                <span className="text-sm font-medium text-[var(--text)]">
                  {totalNutrition.sugar.toFixed(1)}g
                </span>
              </div>
            )}
            
            {totalNutrition.sodium && (
              <div className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2">
                <span className="text-sm text-[var(--muted)]">Sodium</span>
                <span className="text-sm font-medium text-[var(--text)]">
                  {totalNutrition.sodium.toFixed(0)}mg
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="border-t border-[var(--border)] pt-4">
        <div className="grid grid-cols-2 gap-4 text-center">
          <div>
            <div className="text-lg font-semibold text-[var(--text)]">
              {((totalNutrition.protein * 4 + totalNutrition.carbohydrates * 4 + totalNutrition.fat * 9) / totalNutrition.calories * 100 || 0).toFixed(0)}%
            </div>
            <div className="text-xs text-[var(--muted)]">Macro accuracy</div>
          </div>
          
          <div>
            <div className="text-lg font-semibold text-[var(--text)]">
              {targetValues ? Math.round((totalNutrition.calories / targetValues.calories) * 100) : 0}%
            </div>
            <div className="text-xs text-[var(--muted)]">Daily goal</div>
          </div>
        </div>
      </div>

      {progress && (
        <div className="rounded-[8px] border border-[var(--border)] p-4">
          <h5 className="mb-2 text-sm font-semibold text-[var(--text)]">Recommendations</h5>
          <div className="space-y-1 text-xs text-[var(--muted)]">
            {progress.calories.percentage < 80 && (
              <p>Consider adding more calories to meet your daily goal</p>
            )}
            {progress.protein.percentage < 80 && (
              <p>Include more protein-rich foods in your diet</p>
            )}
            {progress.calories.isExceeded && (
              <p>You&apos;ve exceeded your calorie target for today</p>
            )}
            {!progress.calories.isExceeded && !progress.protein.percentage && !progress.carbohydrates.percentage && (
              <p>Great start. Keep logging your meals throughout the day</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
