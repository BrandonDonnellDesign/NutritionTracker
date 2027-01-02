import { NextResponse } from 'next/server';

const OPEN_FOOD_FACTS = 'https://world.openfoodfacts.org';
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_SEARCH_LENGTH = 100;
const MAX_PAGE_SIZE = 50;
const ALLOWED_SEARCH_PARAMS = new Set([
  'search_terms',
  'search_simple',
  'action',
  'json',
  'page_size',
  'page',
  'sort_by',
]);
const ALLOWED_SORT_VALUES = new Set([
  'popularity_key',
  'product_name',
  'ecoscore',
  'nutriscore',
  'nothing',
]);

function isPositiveInteger(value, max) {
  if (!/^\d+$/.test(value)) return false;
  const parsed = Number(value);
  return parsed >= 1 && parsed <= max;
}

export async function GET(request) {
  const barcode = request.nextUrl.searchParams.get('barcode');
  let targetUrl;

  if (barcode) {
    if (!/^\d{6,18}$/.test(barcode)) {
      return NextResponse.json({ error: 'Invalid barcode' }, { status: 400 });
    }
    targetUrl = new URL(`/api/v0/product/${barcode}.json`, OPEN_FOOD_FACTS);
  } else {
    const query = request.nextUrl.searchParams.get('search_terms')?.trim();
    if (!query) {
      return NextResponse.json({ error: 'A search term is required' }, { status: 400 });
    }
    if (query.length > MAX_SEARCH_LENGTH) {
      return NextResponse.json(
        { error: `Search terms must be ${MAX_SEARCH_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }

    targetUrl = new URL('/cgi/search.pl', OPEN_FOOD_FACTS);
    targetUrl.searchParams.set('search_terms', query);

    for (const [key, value] of request.nextUrl.searchParams.entries()) {
      if (key === 'search_terms' || key === 'barcode') continue;
      if (!ALLOWED_SEARCH_PARAMS.has(key)) continue;

      if (key === 'page_size' && !isPositiveInteger(value, MAX_PAGE_SIZE)) {
        return NextResponse.json({ error: 'Invalid page_size' }, { status: 400 });
      }
      if (key === 'page' && !isPositiveInteger(value, 1000)) {
        return NextResponse.json({ error: 'Invalid page' }, { status: 400 });
      }
      if (key === 'sort_by' && !ALLOWED_SORT_VALUES.has(value)) {
        return NextResponse.json({ error: 'Invalid sort_by' }, { status: 400 });
      }
      if ((key === 'search_simple' || key === 'json' || key === 'action') && value.length > 20) {
        return NextResponse.json({ error: `Invalid ${key}` }, { status: 400 });
      }

      targetUrl.searchParams.set(key, value);
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Nourish/1.0 (nutrition tracking application)'
      },
      next: { revalidate: 300 }
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Food database request failed' },
        { status: response.status }
      );
    }

    return NextResponse.json(await response.json(), {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' }
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    return NextResponse.json(
      { error: timedOut ? 'Food database request timed out' : 'Food database is unavailable' },
      { status: timedOut ? 504 : 503 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
