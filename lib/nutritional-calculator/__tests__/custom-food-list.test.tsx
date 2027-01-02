import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { CustomFoodList } from '../components/CustomFoodList';
import { FoodItem } from '../types';

const customFood: FoodItem = {
  id: 'custom-oats',
  name: 'Overnight Oats',
  brand: 'Kitchen',
  servingSize: 80,
  servingUnit: 'g',
  nutritionalInfo: {
    calories: 300,
    protein: 12,
    carbohydrates: 48,
    fat: 6,
  },
  isCustom: true,
};

describe('CustomFoodList', () => {
  it('shows an empty state when there are no custom foods', () => {
    render(
      <CustomFoodList foods={[]} onEdit={jest.fn()} onDelete={jest.fn()} />
    );

    expect(screen.getByText('No custom foods yet')).toBeInTheDocument();
  });

  it('lists saved foods and supports edit and delete', () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();

    render(
      <CustomFoodList foods={[customFood]} onEdit={onEdit} onDelete={onDelete} />
    );

    expect(screen.getByText('Overnight Oats')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Overnight Oats' }));
    expect(onEdit).toHaveBeenCalledWith(customFood);

    fireEvent.click(screen.getByRole('button', { name: 'Delete Overnight Oats' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith('custom-oats');
  });
});
