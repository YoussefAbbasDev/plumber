import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@vercel/blob', () => ({
  get: vi.fn(),
  put: vi.fn(),
}));

import { get, put } from '@vercel/blob';
import { createBlobStore } from './blob-store.js';

const CATALOG_PATH = 'catalog/products.json';
const PRIVATE_OPTIONS = {
  access: 'private',
  addRandomSuffix: false,
  contentType: 'application/json',
  cacheControlMaxAge: 60,
};

function storedBlob(raw, etag = 'etag-current') {
  return {
    statusCode: 200,
    stream: new Response(raw).body,
    blob: { etag },
  };
}

function preconditionFailed() {
  const error = new Error('Precondition failed: ETag mismatch.');
  error.name = 'BlobPreconditionFailedError';
  return error;
}

let consoleErrorSpy;
let consoleWarnSpy;

beforeEach(() => {
  vi.clearAllMocks();
  consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  consoleErrorSpy.mockRestore();
  consoleWarnSpy.mockRestore();
});

describe('Vercel Blob store', () => {
  it('reads the private catalog fresh from origin storage', async () => {
    const catalog = { version: 1, products: [{ id: 'p1' }] };
    const raw = JSON.stringify(catalog);
    get.mockResolvedValue(storedBlob(raw, 'etag-1'));

    const store = createBlobStore();
    const result = await store.read();

    expect(get).toHaveBeenCalledWith(CATALOG_PATH, {
      access: 'private',
      useCache: false,
    });
    expect(result).toEqual({ data: catalog, raw, etag: 'etag-1' });
  });

  it('returns null when the catalog does not exist yet', async () => {
    get.mockResolvedValue(null);

    const result = await createBlobStore().read();

    expect(result).toBeNull();
  });

  it('creates the initial catalog without overwriting an existing file', async () => {
    const data = { version: 1, products: [] };
    put.mockResolvedValue({ etag: 'etag-new' });

    const result = await createBlobStore().createInitial(data);

    expect(put).toHaveBeenCalledWith(CATALOG_PATH, JSON.stringify(data), {
      ...PRIVATE_OPTIONS,
      allowOverwrite: false,
    });
    expect(result).toEqual({ data, raw: JSON.stringify(data), etag: 'etag-new' });
  });

  it('returns null from createInitial when another request created the file first', async () => {
    const data = { version: 1, products: [] };
    const alreadyExists = new Error('This blob already exists.');
    alreadyExists.name = 'BlobAlreadyExistsError';
    put.mockRejectedValue(alreadyExists);
    get.mockResolvedValue(storedBlob(JSON.stringify(data), 'etag-other'));

    const result = await createBlobStore().createInitial(data);

    expect(result).toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('rethrows the original upload error when it is not an existing file', async () => {
    const data = { version: 1, products: [] };
    const accessDenied = new Error('Access denied');
    accessDenied.name = 'BlobAccessError';
    put.mockRejectedValue(accessDenied);
    get.mockRejectedValue(new Error('read also failed'));

    await expect(createBlobStore().createInitial(data)).rejects.toBe(accessDenied);
  });

  it('backs up the previous catalog, then writes conditionally with ifMatch', async () => {
    const previousRaw = '{"version":1,"products":[{"id":"old"}]}';
    const next = { version: 1, products: [{ id: 'new' }] };
    put
      .mockResolvedValueOnce({ etag: 'etag-backup' })
      .mockResolvedValueOnce({ etag: 'etag-next' });

    const result = await createBlobStore().write(next, {
      etag: 'etag-old',
      previousRaw,
    });

    expect(put).toHaveBeenCalledTimes(2);

    const [backupPath, backupBody, backupOptions] = put.mock.calls[0];
    expect(backupPath).toMatch(/^catalog\/backups\/products-.+-[a-f0-9]{8}\.json$/);
    expect(backupBody).toBe(previousRaw);
    expect(backupOptions).toEqual({ ...PRIVATE_OPTIONS, allowOverwrite: false });

    expect(put).toHaveBeenCalledWith(CATALOG_PATH, JSON.stringify(next), {
      ...PRIVATE_OPTIONS,
      allowOverwrite: true,
      ifMatch: 'etag-old',
    });
    expect(result).toEqual({
      data: next,
      raw: JSON.stringify(next),
      etag: 'etag-next',
    });
  });

  it('returns null on ETag conflict so the service can retry', async () => {
    const previousRaw = '{"version":1,"products":[]}';
    put
      .mockResolvedValueOnce({ etag: 'etag-backup' })
      .mockRejectedValueOnce(preconditionFailed());

    const result = await createBlobStore().write(
      { version: 1, products: [{ id: 'new' }] },
      { etag: 'etag-stale', previousRaw },
    );

    expect(result).toBeNull();
  });

  it('still saves the catalog when writing the backup fails', async () => {
    const previousRaw = '{"version":1,"products":[]}';
    const next = { version: 1, products: [{ id: 'new' }] };
    put
      .mockRejectedValueOnce(new Error('backup unavailable'))
      .mockResolvedValueOnce({ etag: 'etag-next' });

    const result = await createBlobStore().write(next, {
      etag: 'etag-old',
      previousRaw,
    });

    expect(result.etag).toBe('etag-next');
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it('rethrows non-conflict write errors', async () => {
    const failure = new Error('service unavailable');
    put
      .mockResolvedValueOnce({ etag: 'etag-backup' })
      .mockRejectedValueOnce(failure);

    await expect(
      createBlobStore().write(
        { version: 1, products: [] },
        { etag: 'etag-old', previousRaw: '{"version":1,"products":[]}' },
      ),
    ).rejects.toBe(failure);
  });
});
