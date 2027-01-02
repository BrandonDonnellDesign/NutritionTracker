/**
 * /api/foods input validation.
 *
 * Intended behavior: reject malformed barcodes and empty searches before
 * calling Open Food Facts, and avoid forwarding arbitrary query parameters.
 *
 * Current handler already rejects invalid barcodes and missing search terms.
 * Extra hardening (query length limits and a search-param allowlist) is
 * recorded as skipped cases for the Backend track.
 *
 * @jest-environment node
 */

import { GET } from './route.js';

function makeRequest(url) {
  return { nextUrl: new URL(url, 'http://localhost:3000') };
}

describe('/api/foods input validation', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('rejects a request with neither a barcode nor a search term', async () => {
    const response = await GET(makeRequest('/api/foods'));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toMatch(/search term/i);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('rejects a blank search term', async () => {
    const response = await GET(makeRequest('/api/foods?search_terms=%20%20'));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toMatch(/search term/i);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('rejects barcodes that are not 6 to 18 digits', async () => {
    const response = await GET(makeRequest('/api/foods?barcode=abc123'));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toMatch(/invalid barcode/i);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('rejects barcodes that are too short', async () => {
    const response = await GET(makeRequest('/api/foods?barcode=12345'));

    expect(response.status).toBe(400);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('looks up a valid barcode against Open Food Facts', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ status: 1, product: { code: '1234567890123' } }),
    });

    const response = await GET(makeRequest('/api/foods?barcode=1234567890123'));
    const requestedUrl = global.fetch.mock.calls[0][0];

    expect(response.status).toBe(200);
    expect(String(requestedUrl)).toBe(
      'https://world.openfoodfacts.org/api/v0/product/1234567890123.json'
    );
  });

  it('searches Open Food Facts when a search term is provided', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ products: [] }),
    });

    const response = await GET(makeRequest('/api/foods?search_terms=apple'));
    const requestedUrl = new URL(String(global.fetch.mock.calls[0][0]));

    expect(response.status).toBe(200);
    expect(requestedUrl.origin + requestedUrl.pathname).toBe(
      'https://world.openfoodfacts.org/cgi/search.pl'
    );
    expect(requestedUrl.searchParams.get('search_terms')).toBe('apple');
  });

  // SKIP: intended hardening — reject oversized search strings before proxying.
  it.skip('rejects search terms longer than 100 characters', async () => {
    const longQuery = 'a'.repeat(101);
    const response = await GET(
      makeRequest(`/api/foods?search_terms=${encodeURIComponent(longQuery)}`)
    );

    expect(response.status).toBe(400);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  // SKIP: intended hardening — forward only known Open Food Facts search params
  // instead of copying every query key from the incoming request.
  it.skip('does not forward unexpected query parameters to Open Food Facts', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ products: [] }),
    });

    await GET(makeRequest('/api/foods?search_terms=apple&redirect=https://example.com'));

    const requestedUrl = new URL(String(global.fetch.mock.calls[0][0]));
    expect(requestedUrl.searchParams.get('redirect')).toBeNull();
  });
});
