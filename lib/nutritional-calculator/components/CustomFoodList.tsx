'use client';

import React, { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { FoodItem } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface CustomFoodListProps {
  foods: FoodItem[];
  onEdit: (food: FoodItem) => void;
  onDelete: (foodId: string) => void;
  onSelect?: (food: FoodItem) => void;
}

export function CustomFoodList({ foods, onEdit, onDelete, onSelect }: CustomFoodListProps) {
  const [pendingDelete, setPendingDelete] = useState<FoodItem | null>(null);

  if (foods.length === 0) {
    return (
      <div className="rounded-[8px] border border-dashed border-[var(--border)] px-4 py-8 text-center">
        <p className="text-sm font-semibold text-[var(--text)]">No custom foods yet</p>
        <p className="mt-1 text-sm text-[var(--muted)]">Save a custom food to reuse it later.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-[8px] border border-[var(--border)]">
        {foods.map((food) => (
          <li key={food.id} className="flex items-start justify-between gap-3 bg-[var(--surface)] p-3">
            <button
              type="button"
              className="min-w-0 flex-1 text-left"
              onClick={() => onSelect?.(food)}
            >
              <div className="truncate text-sm font-semibold text-[var(--text)]">{food.name}</div>
              {food.brand && (
                <div className="mt-1 truncate text-xs text-[var(--muted)]">{food.brand}</div>
              )}
              <div className="mt-1 text-xs text-[var(--muted)]">
                {food.servingSize} {food.servingUnit} · {Math.round(food.nutritionalInfo.calories)} kcal
              </div>
            </button>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                className="icon-button size-9"
                title={`Edit ${food.name}`}
                aria-label={`Edit ${food.name}`}
                onClick={() => onEdit(food)}
              >
                <Pencil className="size-4" />
              </button>
              <button
                type="button"
                className="icon-button size-9"
                title={`Delete ${food.name}`}
                aria-label={`Delete ${food.name}`}
                onClick={() => setPendingDelete(food)}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) onDelete(pendingDelete.id);
          setPendingDelete(null);
        }}
        title="Delete custom food"
        description={`Delete "${pendingDelete?.name ?? 'this food'}" from your saved foods? Logged meals that already used it will stay in the food log.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
      />
    </div>
  );
}
