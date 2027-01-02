import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { AddFoodModal } from '../components/AddFoodModal';
import { FoodItem } from '../types';

const mockFood: FoodItem = {
  id: 'scanned-1',
  name: 'Scanned Granola',
  servingSize: 100,
  servingUnit: 'g',
  nutritionalInfo: {
    calories: 410,
    protein: 8,
    carbohydrates: 64,
    fat: 12,
  },
};

jest.mock('../components/FoodSearch', () => ({
  FoodSearch: () => <div>Food search</div>,
}));

jest.mock('../components/BarcodeScanner', () => ({
  BarcodeScanner: ({ onScanSuccess }: { onScanSuccess: (barcode: string) => void }) => (
    <button type="button" onClick={() => onScanSuccess('1234567890123')}>
      Simulate scan
    </button>
  ),
}));

const searchByBarcode = jest.fn();

jest.mock('../services/food-database.service', () => ({
  FoodDatabaseServiceImpl: jest.fn().mockImplementation(() => ({
    searchByBarcode,
  })),
}));

describe('AddFoodModal barcode lookup', () => {
  beforeEach(() => {
    searchByBarcode.mockReset();
    window.alert = jest.fn();
  });

  it('looks up a scanned barcode instead of showing a stub alert', async () => {
    searchByBarcode.mockResolvedValueOnce(mockFood);

    render(
      <AddFoodModal
        isOpen
        onClose={jest.fn()}
        onFoodSelect={jest.fn()}
      />
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /Scan Barcode/i }));
    await user.click(await screen.findByRole('button', { name: 'Simulate scan' }));

    await waitFor(() => {
      expect(searchByBarcode).toHaveBeenCalledWith('1234567890123');
    });
    expect(await screen.findByText('Scanned Granola')).toBeInTheDocument();
    expect(window.alert).not.toHaveBeenCalled();
  });
});
