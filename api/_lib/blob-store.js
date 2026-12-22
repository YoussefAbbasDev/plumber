import crypto from 'node:crypto';
import { get, put } from '@vercel/blob';

const CATALOG_PATH = 'catalog/products.json';
const BACKUP_PREFIX = 'catalog/backups/';
const BLOB_OPTIONS = {
  access: 'private',
  addRandomSuffix: false,
  contentType: 'application/json',
  cacheControlMaxAge: 60,
};

function isPreconditionFailed(error) {
  return error?.name === 'BlobPreconditionFailedError';
}

function backupPath() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `${BACKUP_PREFIX}products-${stamp}-${crypto.randomUUID().slice(0, 8)}.json`;
}

export function createBlobStore() {
  async function read() {
    const result = await get(CATALOG_PATH, {
      access: BLOB_OPTIONS.access,
      useCache: false,
    });
    if (!result || result.statusCode !== 200) return null;

    const raw = await new Response(result.stream).text();
    return {
      data: JSON.parse(raw),
      raw,
      etag: result.blob.etag,
    };
  }

  return {
    read,

    async createInitial(data) {
      const raw = JSON.stringify(data);
      try {
        const blob = await put(CATALOG_PATH, raw, {
          ...BLOB_OPTIONS,
          allowOverwrite: false,
        });
        return { data, raw, etag: blob.etag };
      } catch (error) {
        // If another request created the file first, let the caller read it.
        const existing = await read().catch(() => null);
        if (existing) return null;
        throw error;
      }
    },

    async write(data, { etag, previousRaw }) {
      if (previousRaw) {
        try {
          await put(backupPath(), previousRaw, {
            ...BLOB_OPTIONS,
            allowOverwrite: false,
          });
        } catch (error) {
          console.error('Catalog backup failed:', error);
        }
      }

      try {
        const blob = await put(CATALOG_PATH, JSON.stringify(data), {
          ...BLOB_OPTIONS,
          allowOverwrite: true,
          ifMatch: etag,
        });
        return { data, raw: JSON.stringify(data), etag: blob.etag };
      } catch (error) {
        if (isPreconditionFailed(error)) return null;
        throw error;
      }
    },
  };
}
