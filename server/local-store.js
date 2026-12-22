import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

function etagOf(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24);
}

/**
 * Local file-backed store used only by the Vite dev server.
 * Production uses Vercel Blob (api/_lib/blob-store.js).
 */
export function createLocalStore(rootDir) {
  const dataDir = path.join(rootDir, '.local-data');
  const filePath = path.join(dataDir, 'products.json');
  const backupDir = path.join(dataDir, 'backups');
  let writeTail = Promise.resolve();

  async function read() {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      return { data: JSON.parse(raw), raw, etag: etagOf(raw) };
    } catch (error) {
      if (error?.code === 'ENOENT') return null;
      throw error;
    }
  }

  return {
    read,

    async createInitial(data) {
      await fs.mkdir(dataDir, { recursive: true });
      const raw = JSON.stringify(data, null, 2);
      try {
        await fs.writeFile(filePath, raw, { encoding: 'utf8', flag: 'wx' });
      } catch (error) {
        if (error?.code === 'EEXIST') return null;
        throw error;
      }
      return { data, raw, etag: etagOf(raw) };
    },

    write(data, { etag, previousRaw }) {
      const task = writeTail.then(async () => {
        const current = await read();
        if (!current || current.etag !== etag) return null;

        if (previousRaw) {
          try {
            await fs.mkdir(backupDir, { recursive: true });
            const stamp = new Date().toISOString().replace(/[:.]/g, '-');
            const backupFile = path.join(
              backupDir,
              `products-${stamp}-${crypto.randomUUID().slice(0, 8)}.json`,
            );
            await fs.writeFile(backupFile, previousRaw, 'utf8');
          } catch (error) {
            console.warn('Local catalog backup failed:', error);
          }
        }

        const raw = JSON.stringify(data, null, 2);
        const tempFile = `${filePath}.${process.pid}.${Date.now()}.tmp`;
        await fs.writeFile(tempFile, raw, 'utf8');
        await fs.rename(tempFile, filePath);
        return { data, raw, etag: etagOf(raw) };
      });

      writeTail = task.catch(() => {});
      return task;
    },
  };
}
