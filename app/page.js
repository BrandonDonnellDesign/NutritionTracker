'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Moon, Plus, ScanLine, Search, Settings2, Sun, Target } from 'lucide-react';
import { 
  BarcodeScanner, 
  FoodSearch, 
  FoodLog, 
  DailySummary,
  AddFoodModal,
  UnitPreferencesModal,
  NutritionGoalsModal,
  ErrorBoundary,
  AccountControls,
  CustomFoodList,
  ToastProvider,
  useToast
} from '../lib/nutritional-calculator/components';
import { 
  NutritionCalculatorServiceImpl
} from '../lib/nutritional-calculator/services';
import { SyncedStorageService, setSyncSignedIn } from '../lib/nutritional-calculator/services/synced-storage.service';
import { NutritionGoalsService } from '../lib/nutritional-calculator/services/nutrition-goals.service';
import { ThemeProvider, useTheme, isTheme } from '../lib/nutritional-calculator/contexts/ThemeContext';
import { syncPreferencesToAccount } from '../lib/nutritional-calculator/utils/preferences-sync';

function NutritionalCalculatorContent() {
  const { theme, toggleTheme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [foodLogEntries, setFoodLogEntries] = useState([]);
  const [isAddFoodModalOpen, setIsAddFoodModalOpen] = useState(false);
  const [editingCustomFood, setEditingCustomFood] = useState(null);
  const [customFoodModalTab, setCustomFoodModalTab] = useState('custom');
  const [isUnitPreferencesOpen, setIsUnitPreferencesOpen] = useState(false);
  const [isNutritionGoalsOpen, setIsNutritionGoalsOpen] = useState(false);
  const [nutritionGoals, setNutritionGoals] = useState(() => NutritionGoalsService.loadGoals());
  const [activeTab, setActiveTab] = useState('search');
  const [isScannerActive, setIsScannerActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [unitPreferencesVersion, setUnitPreferencesVersion] = useState(0);
  const [signedIn, setSignedIn] = useState(false);
  const [customFoods, setCustomFoods] = useState([]);

  const [nutritionService] = useState(() => new NutritionCalculatorServiceImpl());
  const [storageService] = useState(() => new SyncedStorageService(false));

  const refreshCustomFoods = async () => {
    try {
      const foods = await storageService.loadCustomFoods();
      setCustomFoods(foods);
    } catch (err) {
      console.error('Error loading custom foods:', err);
    }
  };

  useEffect(() => {
    if (!signedIn) return;

    async function loadRemoteProfile() {
      try {
        const [goalsResponse, preferencesResponse] = await Promise.all([
          fetch('/api/goals'),
          fetch('/api/preferences'),
        ]);
        if (goalsResponse.ok) {
          const body = await goalsResponse.json();
          if (body.goals) {
            NutritionGoalsService.saveGoals(body.goals);
            setNutritionGoals(body.goals);
          }
        }
        if (preferencesResponse.ok) {
          const body = await preferencesResponse.json();
          if (body.preferences?.units) {
            localStorage.setItem('nutritional_calculator_units', JSON.stringify(body.preferences.units));
            setUnitPreferencesVersion((version) => version + 1);
          }
          if (isTheme(body.preferences?.theme)) {
            setTheme(body.preferences.theme);
          }
        }
      } catch (err) {
        console.error('Error loading account profile:', err);
      }
    }

    void loadRemoteProfile();
  }, [signedIn, setTheme]);

  useEffect(() => {
    let cancelled = false;

    async function loadFoodLog() {
      try {
        setLoading(true);
        const entries = await storageService.loadFoodLog(currentDate);
        if (!cancelled) setFoodLogEntries(entries);
      } catch (err) {
        if (!cancelled) setError('Failed to load food log');
        console.error('Error loading food log:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    async function loadCustomFoods() {
      try {
        const foods = await storageService.loadCustomFoods();
        if (!cancelled) setCustomFoods(foods);
      } catch (err) {
        console.error('Error loading custom foods:', err);
      }
    }

    void loadFoodLog();
    void loadCustomFoods();
    return () => { cancelled = true; };
  }, [currentDate, storageService, signedIn]);

  const dailyNutrition = useMemo(() => {
    if (foodLogEntries.length === 0) {
      return { calories: 0, protein: 0, carbohydrates: 0, fat: 0 };
    }
    return nutritionService.aggregateDailyNutrition(foodLogEntries);
  }, [foodLogEntries, nutritionService]);

  const persistFoodLog = async (nextEntries, previousEntries) => {
    setFoodLogEntries(nextEntries);
    try {
      await storageService.saveFoodLog(currentDate, nextEntries);
    } catch (err) {
      setFoodLogEntries(previousEntries);
      setError('Failed to save food log. Your last change was not stored.');
      showToast('Failed to save food log. Your last change was not stored.', 'error');
      console.error('Error saving food log:', err);
    }
  };

  const handleFoodSelect = (food) => {
    const nutritionalValues = nutritionService.calculateNutritionForServing(
      food.nutritionalInfo,
      food.servingSize,
      food.servingSize
    );

    const newEntry = {
      id: `entry-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      foodItem: food,
      servingSize: food.servingSize,
      servingUnit: food.servingUnit,
      timestamp: new Date(),
      nutritionalValues
    };

    const previousEntries = foodLogEntries;
    const updatedEntries = [...foodLogEntries, newEntry];
    persistFoodLog(updatedEntries, previousEntries);
    setIsAddFoodModalOpen(false);
    setEditingCustomFood(null);
    showToast(`${food.name} added to the log`, 'success');
  };

  const handleEntryUpdate = (updatedEntry) => {
    const updatedNutrition = nutritionService.calculateNutritionForServing(
      updatedEntry.foodItem.nutritionalInfo,
      updatedEntry.foodItem.servingSize,
      updatedEntry.servingSize
    );

    const entryWithUpdatedNutrition = {
      ...updatedEntry,
      nutritionalValues: updatedNutrition
    };

    const previousEntries = foodLogEntries;
    const updatedEntries = foodLogEntries.map(entry =>
      entry.id === updatedEntry.id ? entryWithUpdatedNutrition : entry
    );

    persistFoodLog(updatedEntries, previousEntries);
  };

  const handleEntryDelete = (entryId) => {
    const previousEntries = foodLogEntries;
    const updatedEntries = foodLogEntries.filter(entry => entry.id !== entryId);
    persistFoodLog(updatedEntries, previousEntries);
  };

  const handleScanSuccess = async (barcode) => {
    setIsScannerActive(true);
    setActiveTab('search');
    
    try {
      const { FoodDatabaseServiceImpl } = await import('../lib/nutritional-calculator/services');
      const foodService = new FoodDatabaseServiceImpl();
      const food = await foodService.searchByBarcode(barcode);
      
      if (food) {
        handleFoodSelect(food);
      } else {
        const message = `No food found for barcode: ${barcode}. Try searching manually.`;
        setError(message);
        showToast(message, 'error');
      }
    } catch (err) {
      console.error('Error looking up barcode:', err);
      const message = `Failed to look up barcode: ${barcode}. Try searching manually.`;
      setError(message);
      showToast(message, 'error');
    }
  };

  const handleScanError = (scanError) => {
    console.error('Scan error:', scanError);
    showToast(scanError, 'error');
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  };

  const goToPreviousDay = () => {
    const previousDay = new Date(currentDate);
    previousDay.setDate(previousDay.getDate() - 1);
    setCurrentDate(previousDay);
  };

  const goToNextDay = () => {
    const nextDay = new Date(currentDate);
    nextDay.setDate(nextDay.getDate() + 1);
    setCurrentDate(nextDay);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const handleAuthChange = (nextSignedIn) => {
    setSyncSignedIn(nextSignedIn);
    storageService.setSignedIn(nextSignedIn);
    setSignedIn(nextSignedIn);
  };

  const persistThemeIfSignedIn = (nextTheme) => {
    if (!signedIn) return;
    void syncPreferencesToAccount(nextTheme).catch((err) => {
      showToast('Theme was saved on this device, but syncing to your account failed.', 'error');
      console.error('Error syncing theme preference:', err);
    });
  };

  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    persistThemeIfSignedIn(nextTheme);
  };

  const handleNutritionGoalsSave = (goals) => {
    try {
      NutritionGoalsService.saveGoals(goals);
      setNutritionGoals(goals);
      if (signedIn) {
        void fetch('/api/goals', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...goals, updatedAt: new Date().toISOString() }),
        }).catch((err) => {
          setError('Goals were saved on this device, but syncing to your account failed.');
          showToast('Goals were saved on this device, but syncing to your account failed.', 'error');
          console.error('Error syncing nutrition goals:', err);
        });
      }
    } catch (err) {
      setError('Failed to save nutrition goals');
      showToast('Failed to save nutrition goals', 'error');
      console.error('Error saving nutrition goals:', err);
    }
  };

  const handleUnitPreferencesSave = () => {
    setUnitPreferencesVersion((version) => version + 1);
    if (signedIn) {
      void syncPreferencesToAccount(theme).catch((err) => {
        setError('Unit preferences were saved on this device, but syncing to your account failed.');
        showToast('Unit preferences were saved on this device, but syncing to your account failed.', 'error');
        console.error('Error syncing unit preferences:', err);
      });
    }
  };

  const openCustomFoodModal = (food = null) => {
    setEditingCustomFood(food);
    setCustomFoodModalTab('custom');
    setIsAddFoodModalOpen(true);
  };

  const handleDeleteCustomFood = async (foodId) => {
    try {
      await storageService.deleteCustomFood(foodId);
      await refreshCustomFoods();
      showToast('Custom food deleted', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete custom food';
      setError(message);
      showToast(message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]"></div>
          <p className="mt-4 text-sm text-[var(--muted)]">Loading Nourish...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Nourish</h1>
              <p className="text-xs text-[var(--muted)]">Daily nutrition log</p>
            </div>
            
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <AccountControls onAuthChange={handleAuthChange} />

              <button
                onClick={handleToggleTheme}
                className="icon-button"
                title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              >
                {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>

              <button
                onClick={() => setIsUnitPreferencesOpen(true)}
                className="icon-button"
                title="Unit preferences"
                aria-label="Unit preferences"
              >
                <Settings2 className="size-4" />
              </button>

              <button
                onClick={() => setIsNutritionGoalsOpen(true)}
                className="icon-button"
                title="Nutrition goals"
                aria-label="Nutrition goals"
              >
                <Target className="size-4" />
              </button>

              <div className="flex min-w-0 flex-1 items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-1 sm:flex-none">
                <button
                  onClick={goToPreviousDay}
                  className="icon-button size-9 border-0 bg-transparent"
                  title="Previous day"
                  aria-label="Previous day"
                >
                  <ChevronLeft className="size-4" />
                </button>
                
                <div className="min-w-0 flex-1 text-center sm:min-w-36">
                  <div className="truncate text-sm font-semibold">
                    {formatDate(currentDate)}
                  </div>
                  {currentDate.toDateString() !== new Date().toDateString() && (
                    <button
                      onClick={goToToday}
                      className="text-xs font-semibold text-[var(--accent)]"
                    >
                      Go to today
                    </button>
                  )}
                </div>
                
                <button
                  onClick={goToNextDay}
                  className="icon-button size-9 border-0 bg-transparent"
                  title="Next day"
                  aria-label="Next day"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {error && (
        <div className="border-b border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3">
          <div className="mx-auto flex max-w-6xl items-start gap-3">
            <p className="flex-1 text-sm text-[var(--danger)]">{error}</p>
            <button
              onClick={() => setError(null)}
              className="text-sm font-semibold text-[var(--danger)]"
              aria-label="Dismiss error"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6">
          <h2 className="text-2xl font-semibold tracking-tight">Today</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Log meals, review macros, and stay aligned with your goals.</p>
        </div>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(260px,0.85fr)_minmax(0,2fr)] lg:gap-6">
          <aside className="lg:sticky lg:top-24">
            <div className="surface p-4 sm:p-5">
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">Daily overview</h2>
              <DailySummary
                date={currentDate}
                totalNutrition={dailyNutrition}
                targetValues={nutritionGoals}
              />
            </div>
          </aside>

          <div className="min-w-0 space-y-4">
            <section className="surface overflow-visible">
              <div className="p-4 sm:p-5">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold tracking-tight">Add food</h2>
                    <p className="mt-1 text-sm text-[var(--muted)]">Search the database or scan a package.</p>
                  </div>
                  <button
                    onClick={() => openCustomFoodModal(null)}
                    className="btn-primary shrink-0"
                    aria-label="Custom food"
                  >
                    <Plus className="size-4" />
                    <span className="hidden sm:inline">Custom food</span>
                    <span className="sm:hidden">Custom</span>
                  </button>
                </div>

                <div className="mb-4 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-1">
                  <nav className="grid grid-cols-2 gap-1" aria-label="Food input method">
                    <button
                      onClick={() => {
                        setActiveTab('search');
                        setIsScannerActive(false);
                        setError(null);
                      }}
                      className={`flex items-center justify-center gap-2 rounded-[6px] px-3 py-2 text-sm font-semibold ${
                        activeTab === 'search'
                          ? 'bg-[var(--surface)] text-[var(--text)]'
                          : 'text-[var(--muted)]'
                      }`}
                    >
                      <Search className="size-4" />
                      Food Search
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('scanner');
                        setIsScannerActive(true);
                        setError(null);
                      }}
                      className={`flex items-center justify-center gap-2 rounded-[6px] px-3 py-2 text-sm font-semibold ${
                        activeTab === 'scanner'
                          ? 'bg-[var(--surface)] text-[var(--text)]'
                          : 'text-[var(--muted)]'
                      }`}
                    >
                      <ScanLine className="size-4" />
                      Barcode Scanner
                    </button>
                  </nav>
                </div>

                <div className="min-h-48">
                  {activeTab === 'search' && (
                    <FoodSearch
                      onFoodSelect={handleFoodSelect}
                      placeholder="Search for food items..."
                      clearOnSelect
                    />
                  )}
                  
                  {activeTab === 'scanner' && (
                    <BarcodeScanner
                      onScanSuccess={handleScanSuccess}
                      onScanError={handleScanError}
                      isActive={isScannerActive}
                    />
                  )}
                </div>
              </div>
            </section>

            <section className="surface">
              <div className="p-4 sm:p-5">
                <div className="mb-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">Saved foods</p>
                    <h2 className="mt-1 text-lg font-semibold tracking-tight">Custom foods</h2>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => openCustomFoodModal(null)}
                  >
                    Add
                  </button>
                </div>
                <CustomFoodList
                  foods={customFoods}
                  onEdit={(food) => openCustomFoodModal(food)}
                  onDelete={(foodId) => void handleDeleteCustomFood(foodId)}
                  onSelect={handleFoodSelect}
                />
              </div>
            </section>

            <section className="surface">
              <div className="p-4 sm:p-5">
                <div className="mb-4 flex items-end justify-between gap-3 border-b border-[var(--border)] pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">Today&apos;s meals</p>
                    <h2 className="mt-1 text-lg font-semibold tracking-tight">
                      Food log <span className="text-[var(--muted)]">· {foodLogEntries.length}</span>
                    </h2>
                  </div>
                  {foodLogEntries.length > 0 && (
                    <span className="rounded-[8px] border border-[var(--border)] px-2 py-1 text-xs font-semibold text-[var(--text)]">
                      {Math.round(dailyNutrition.calories)} kcal
                    </span>
                  )}
                </div>
                
                <FoodLog
                  key={unitPreferencesVersion}
                  date={currentDate}
                  entries={foodLogEntries}
                  onEntryUpdate={handleEntryUpdate}
                  onEntryDelete={handleEntryDelete}
                />
              </div>
            </section>
          </div>
        </div>
      </main>

      {isAddFoodModalOpen && (
        <AddFoodModal
          isOpen={isAddFoodModalOpen}
          onClose={() => {
            setIsAddFoodModalOpen(false);
            setEditingCustomFood(null);
          }}
          onFoodSelect={handleFoodSelect}
          initialTab={customFoodModalTab}
          editingFood={editingCustomFood}
          onCustomFoodsChange={() => void refreshCustomFoods()}
        />
      )}

      <UnitPreferencesModal
        isOpen={isUnitPreferencesOpen}
        onClose={() => setIsUnitPreferencesOpen(false)}
        onSave={handleUnitPreferencesSave}
      />

      {isNutritionGoalsOpen && (
        <NutritionGoalsModal
          isOpen={isNutritionGoalsOpen}
          onClose={() => setIsNutritionGoalsOpen(false)}
          currentGoals={nutritionGoals}
          onSave={handleNutritionGoalsSave}
        />
      )}
    </div>
  );
}

export default function Home() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <NutritionalCalculatorContent />
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
