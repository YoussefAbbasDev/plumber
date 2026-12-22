import { createLocalStore } from './local-store.js';
import {
  createProductService,
  routeProductRequest,
} from '../api/_lib/product-service.js';

const MAX_BODY_BYTES = 64 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new SyntaxError('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

/**
 * Emulates /api/products and /api/products/:id during `npm run dev`
 * using a local JSON file, so the app works without a Vercel Blob store.
 */
export function localProductsApiPlugin(rootDir) {
  let service = null;

  return {
    name: 'local-products-api',
    configureServer(server) {
      if (!service) service = createProductService(createLocalStore(rootDir));

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const pathname = url.pathname.replace(/\/+$/, '') || '/';

        if (pathname !== '/api/products' && !pathname.startsWith('/api/products/')) {
          return next();
        }

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, max-age=0');

        try {
          const method = (req.method || 'GET').toUpperCase();
          let id = null;

          if (pathname !== '/api/products') {
            const match = pathname.match(/^\/api\/products\/([^/]+)$/);
            if (!match) {
              res.statusCode = 404;
              return res.end(JSON.stringify({ error: 'المسار غير موجود.' }));
            }
            id = decodeURIComponent(match[1]);
          }

          let body = null;
          if (['POST', 'PATCH', 'PUT'].includes(method)) {
            body = await readBody(req);
          }

          const result = await routeProductRequest(service, { method, id, body });
          res.statusCode = result.status;
          return res.end(JSON.stringify(result.body));
        } catch (error) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ error: 'البيانات المرسلة غير صالحة.' }));
        }
      });
    },
  };
}
