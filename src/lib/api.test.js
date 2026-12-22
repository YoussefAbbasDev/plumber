import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchProducts } from './api.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('API errors', () => {
  it('shows an object error message without rendering it as [object Object]', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { message: 'Blob store is not connected.' } }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(fetchProducts()).rejects.toMatchObject({
      message: 'Blob store is not connected.',
      status: 500,
    });
  });

  it('includes the HTTP status when the server error has no readable message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: 'FUNCTION_INVOCATION_FAILED' } }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(fetchProducts()).rejects.toMatchObject({
      message: 'حصلت مشكلة، جرّب تاني. (500)',
      status: 500,
    });
  });
});
