# Nourish Interface

## Overview

Nourish is a local-first nutrition tracker built with Next.js 16 and React 19. The dashboard lives at `/` and lets users search foods, scan barcodes, log meals, and review daily nutrition. Food logs and preferences stay in the browser.

## Features Implemented

### 🏠 Main Dashboard
- **Date Navigation**: Navigate between different days with previous/next buttons and "Go to Today" functionality
- **Daily Summary**: Real-time nutritional progress tracking with visual progress bars
- **Responsive Design**: Mobile-friendly interface that works on all screen sizes
- **Error Handling**: Comprehensive error display with user-friendly messages

### 🔍 Food Search & Entry
- **Dual Input Methods**: 
  - Real-time food search with debounced input (300ms delay)
  - Barcode scanner integration with QuaggaJS
- **Smart Search Results**: 
  - Displays food name, brand, serving size, and nutritional preview
  - Handles multiple variants and empty results gracefully
  - Shows categories and additional food information
- **Modal Interface**: Clean modal for adding food items with preview functionality

### 📊 Daily Summary
- **Progress Tracking**: Visual progress bars for calories, protein, carbohydrates, and fat
- **Target Comparison**: Shows progress against recommended daily values
- **Macronutrient Breakdown**: Color-coded display of protein, carbs, and fat
- **Additional Nutrients**: Displays fiber, sugar, and sodium when available
- **Smart Recommendations**: Contextual suggestions based on current intake

### 📝 Food Log Management
- **Organized Display**: Food entries grouped by meal times (breakfast, lunch, dinner, snacks)
- **Inline Editing**: Edit serving sizes directly in the log with real-time nutritional recalculation
- **Entry Management**: Delete entries with confirmation dialogs
- **Timestamp Display**: Shows when each food item was logged
- **Nutritional Summary**: Displays calories and macronutrients for each entry

### 🎨 User Interface Design
- **Modern Styling**: Clean, professional design with Tailwind CSS
- **Accessibility**: Proper ARIA labels, keyboard navigation, and screen reader support
- **Loading States**: Smooth loading indicators and transitions
- **Error States**: User-friendly error messages with actionable suggestions
- **Responsive Layout**: Optimized for desktop, tablet, and mobile devices

## Technical Implementation

### Architecture
- **Component-Based**: Modular React components with clear separation of concerns
- **Service Layer**: Dedicated services for nutrition calculations, storage, and food database
- **Type Safety**: Shared TypeScript types and a project `typecheck` script
- **State Management**: React hooks and context for efficient state management

### Key Components

#### Main Page (`app/page.js`)
- Orchestrates all components and manages global state
- Handles date navigation and food log persistence
- Integrates with storage and calculation services

#### BarcodeScanner (`lib/nutritional-calculator/components/BarcodeScanner.tsx`)
- QuaggaJS integration for real-time barcode detection
- Camera permission handling and fallback to manual entry
- Support for multiple barcode formats (UPC, EAN, Code 128)

#### FoodSearch (`lib/nutritional-calculator/components/FoodSearch.tsx`)
- Debounced search with real-time suggestions
- Comprehensive result display with nutritional previews
- Keyboard navigation and accessibility features

#### FoodLog (`lib/nutritional-calculator/components/FoodLog.tsx`)
- Organized display by meal times
- Inline editing with nutritional recalculation
- Entry management and deletion

#### DailySummary (`lib/nutritional-calculator/components/DailySummary.tsx`)
- Progress visualization with color-coded bars
- Target comparison and recommendations
- Macronutrient breakdown display

#### AddFoodModal (`lib/nutritional-calculator/components/AddFoodModal.tsx`)
- Modal interface for adding food items
- Integration with both search and scanner components
- Serving size adjustment with nutritional preview

### Services Integration

#### NutritionCalculatorService
- Proportional nutritional calculations for serving size adjustments
- Daily nutritional aggregation across all log entries
- Progress calculation against recommended daily values
- Comprehensive data validation

#### StorageService
- localStorage with IndexedDB fallback for data persistence
- Date-based food log organization
- Food item caching with expiration
- Error handling and data recovery

#### FoodDatabaseService
- Open Food Facts API integration for barcode lookup
- Real-time food search with retry mechanisms
- Data validation and transformation
- Comprehensive error handling

## Demo Features

### Food data
Search and barcode lookup use the Open Food Facts API through the same-origin `/api/foods` route. A small local sample list is only a fallback when a browser search cannot reach the API.

### Interactive Features
1. **Search Functionality**: Try searching for "apple", "chicken", or "yogurt"
2. **Food Logging**: Add items to your daily log and see real-time updates
3. **Serving Size Editing**: Modify serving sizes and watch nutritional values recalculate
4. **Date Navigation**: Switch between different days to see separate food logs
5. **Progress Tracking**: Watch progress bars update as you add more food items

## Getting Started

### Prerequisites
- Node.js 20.9+
- npm or yarn package manager

### Installation
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

### Usage
1. Navigate to `http://localhost:3000/`
2. Use the search functionality to find food items
3. Add items to your daily log
4. Monitor your nutritional progress in the daily summary
5. Navigate between different dates to track historical data

## Browser Compatibility
- **Modern Browsers**: Chrome 90+, Firefox 88+, Safari 14+, Edge 90+
- **Mobile Browsers**: iOS Safari 14+, Chrome Mobile 90+
- **Camera Features**: Requires HTTPS for camera access in production

## Performance Features
- **Debounced Search**: Prevents excessive API calls during typing
- **Lazy Loading**: Components load only when needed
- **Efficient Rendering**: Optimized React rendering with proper key props
- **Caching**: Food items cached locally for faster subsequent access
- **SSR Compatibility**: Server-side rendering support with proper hydration

## Security Considerations
- **Input Validation**: `/api/foods` rejects invalid barcodes and empty searches before calling Open Food Facts
- **XSS Protection**: Proper sanitization of user-generated content
- **HTTPS Required**: Camera access requires secure connection in production
- **Data Privacy**: Food logs and preferences stay in local browser storage. Search and barcode lookup send the query or barcode to Open Food Facts through `/api/foods`.

## Future Enhancements
- **Offline Support**: Service worker for offline functionality
- **Data Export**: Export food logs to CSV or PDF
- **Meal Planning**: Advanced meal planning and recipe features
- **Social Features**: Share meals and progress with friends
- **Barcode Database**: Expanded barcode database integration

## Testing
The interface includes comprehensive testing:
- **Unit Tests**: Jest coverage for components, services, and `/api/foods` validation
- **Integration Tests**: End-to-end workflow validation
- **Property-Based Tests**: Universal correctness validation
- **Accessibility Tests**: Screen reader and keyboard navigation testing

## Support
For issues or questions about the nutritional calculator interface, please refer to the component documentation in the respective files or check the test files for usage examples.