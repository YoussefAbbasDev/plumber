import { describe, expect, it, vi } from 'vitest';

vi.mock('./_lib/blob-store.js', () => ({
  createBlobStore: vi.fn(() => ({})),
}));

vi.mock('./_lib/product-service.js', () => ({
  createProductService: vi.fn(() => ({})),
  routeProductRequest: vi.fn().mockResolvedValue({
    status: 200,
    body: { products: [] },
  }),
}));

import handler from './products.js';

describe('products API handler', () => {
  it('loads its library modules and sends the GET response', async () => {
    const response = {
      setHeader: vi.fn(),
      end: vi.fn(),
    };

    await handler({ method: 'GET' }, response);

    expect(response.statusCode).toBe(200);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/json; charset=utf-8',
    );
    expect(response.end).toHaveBeenCalledWith('{"products":[]}');
  });
});
