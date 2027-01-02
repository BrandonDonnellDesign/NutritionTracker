/**
 * Food Search Component
 * Provides real-time food search with debounced input and comprehensive result display
 * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { FoodSearchProps, FoodItem, SearchResult } from '../types';
import { FoodDatabaseServiceImpl } from '../services/food-database.service';
import { Search } from 'lucide-react';

export function FoodSearch({
  onFoodSelect,
  placeholder = "Search for food...",
  clearOnSelect = false,
}: FoodSearchProps) {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult>({ items: [], totalCount: 0, hasMore: false });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const foodDatabaseService = useRef<FoodDatabaseServiceImpl | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      foodDatabaseService.current = new FoodDatabaseServiceImpl();
    }
  }, []);

  const debouncedSearch = useCallback(async (searchQuery: string) => {
    if (searchQuery.trim().length < 2 || !foodDatabaseService.current) {
      setSearchResults({ items: [], totalCount: 0, hasMore: false });
      setIsDropdownOpen(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const results = await foodDatabaseService.current.searchByName(searchQuery.trim(), 10);
      setSearchResults(results);
      setIsDropdownOpen(true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Search failed';
      setError(errorMessage);
      setSearchResults({ items: [], totalCount: 0, hasMore: false });
      setIsDropdownOpen(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newQuery = e.target.value;
    setQuery(newQuery);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      debouncedSearch(newQuery);
    }, 300);
  };

  const handleFoodSelect = (food: FoodItem) => {
    if (clearOnSelect) {
      setQuery('');
      setSearchResults({ items: [], totalCount: 0, hasMore: false });
      setError(null);
    } else {
      setQuery(food.name);
    }
    setIsDropdownOpen(false);
    onFoodSelect(food);
  };

  const handleInputFocus = () => {
    if (searchResults.items.length > 0 || error) {
      setIsDropdownOpen(true);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsDropdownOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div className="relative w-full min-w-0">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="field-search"
          aria-label="Search for food items"
          aria-expanded={isDropdownOpen}
          aria-haspopup="listbox"
          aria-controls="food-search-results"
          role="combobox"
        />
        
        {isLoading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]" data-testid="loading-spinner"></div>
          </div>
        )}
      </div>

      {isDropdownOpen && (
        <div
          ref={dropdownRef}
          id="food-search-results"
          className="absolute z-50 mt-2 max-h-96 w-full overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-1"
          role="listbox"
          aria-label="Search results"
        >
          {error && (
            <div className="p-4 text-sm text-[var(--danger)]">
              <div className="font-semibold">Search Error</div>
              <div className="mt-1">{error}</div>
              <div className="mt-2 text-[var(--muted)]">
                You can try searching with different terms or manually create a custom food entry.
              </div>
            </div>
          )}

          {!error && !isLoading && searchResults.items.length === 0 && query.trim() && (
            <div className="p-4 text-sm text-[var(--muted)]">
              <div className="font-semibold text-[var(--text)]">No results found</div>
              <div className="mt-1">
                No food items found for &quot;{query}&quot;. You can manually create a custom food entry.
              </div>
            </div>
          )}

          {!error && searchResults.items.length > 0 && (
            <>
              {searchResults.items.map((food) => (
                <div
                  key={food.id}
                  onClick={() => handleFoodSelect(food)}
                  className="cursor-pointer rounded-[6px] p-3 hover:bg-[var(--surface-2)]"
                  role="option"
                  aria-selected="false"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleFoodSelect(food);
                    }
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-[var(--text)]">
                        {food.name}
                      </div>
                      
                      {food.brand && (
                        <div className="mt-1 truncate text-sm text-[var(--muted)]">
                          {food.brand}
                        </div>
                      )}
                      
                      <div className="mt-1 text-sm text-[var(--muted)]">
                        Serving: {food.servingSize} {food.servingUnit}
                      </div>
                      
                      {food.categories && food.categories.length > 0 && (
                        <div className="mt-1 truncate text-xs text-[var(--muted)]">
                          {food.categories.slice(0, 2).join(', ')}
                          {food.categories.length > 2 && '...'}
                        </div>
                      )}
                    </div>
                    
                    <div className="shrink-0 text-right text-sm text-[var(--muted)]">
                      <div className="font-semibold text-[var(--text)]">{food.nutritionalInfo.calories} cal</div>
                      <div className="mt-1 text-xs">
                        P: {food.nutritionalInfo.protein}g
                      </div>
                      <div className="text-xs">
                        C: {food.nutritionalInfo.carbohydrates}g
                      </div>
                      <div className="text-xs">
                        F: {food.nutritionalInfo.fat}g
                      </div>
                    </div>
                  </div>
                  
                  {searchResults.items.filter(item => 
                    item.name.toLowerCase().includes(food.name.toLowerCase().split(' ')[0])
                  ).length > 1 && (
                    <div className="mt-2 text-xs text-[var(--accent)]">
                      Multiple variants available
                    </div>
                  )}
                </div>
              ))}
              
              {searchResults.hasMore && (
                <div className="border-t border-[var(--border)] p-3 text-center text-sm text-[var(--muted)]">
                  Showing {searchResults.items.length} of {searchResults.totalCount} results
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
