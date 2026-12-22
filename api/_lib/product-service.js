import crypto from 'node:crypto';
import { PRODUCT_LIMITS } from '../../shared/catalog.js';
import { SEED_PRODUCTS } from '../../shared/seed-products.js';
import { validateProductInput } from '../../shared/validation.js';

const CATALOG_VERSION = 1;

export class AppError extends Error {
  constructor(status, message, errors = null) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.errors = errors;
  }
}

function asCatalog(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.products)) {
    throw new AppError(500, 'بيانات المنتجات المخزنة غير سليمة.');
  }
  return data;
}

export function createProductService(store, options = {}) {
  const maxRetries = options.maxRetries ?? 8;
  const maxProducts = options.maxProducts ?? PRODUCT_LIMITS.maxProducts;
  const seed = options.seed ?? SEED_PRODUCTS;

  async function readCatalog({ initialize = true } = {}) {
    let current = await store.read();
    if (current) {
      return { ...current, data: asCatalog(current.data) };
    }

    if (!initialize) return null;

    const initial = { version: CATALOG_VERSION, products: structuredClone(seed) };
    const created = await store.createInitial(initial);
    if (created) {
      return { ...created, data: asCatalog(created.data ?? initial) };
    }

    current = await store.read();
    if (current) {
      return { ...current, data: asCatalog(current.data) };
    }

    throw new AppError(500, 'تعذر تجهيز مخزن المنتجات.');
  }

  async function mutate(mutator) {
    for (let attempt = 0; attempt < maxRetries; attempt += 1) {
      const current = await readCatalog();
      const draft = {
        version: CATALOG_VERSION,
        products: structuredClone(current.data.products),
      };

      const outcome = mutator(draft.products);
      if (outcome?.changed === false) return outcome.result;

      const written = await store.write(draft, {
        etag: current.etag,
        previousRaw: current.raw,
      });

      if (written) return outcome.result;
    }

    throw new AppError(409, 'الكتالوج بيتغير دلوقتي، جرّب تاني بعد لحظة.');
  }

  return {
    async listProducts() {
      const current = await readCatalog();
      return current.data.products;
    },

    async createProduct(input) {
      return mutate((products) => {
        if (products.length >= maxProducts) {
          throw new AppError(400, `وصلنا للحد الأقصى (${maxProducts} منتج).`);
        }

        const validation = validateProductInput(input);
        if (!validation.ok) {
          throw new AppError(422, 'راجع البيانات المطلوبة.', validation.errors);
        }

        const now = new Date().toISOString();
        const product = {
          id: crypto.randomUUID(),
          ...validation.value,
          createdAt: now,
          updatedAt: now,
        };
        products.unshift(product);
        return { result: product };
      });
    },

    async updateProduct(id, input) {
      if (!id) throw new AppError(400, 'المنتج غير محدد.');

      return mutate((products) => {
        const index = products.findIndex((product) => product.id === id);
        if (index === -1) {
          throw new AppError(404, 'المنتج مش موجود، يمكن اتمسح بالفعل.');
        }

        const validation = validateProductInput(input);
        if (!validation.ok) {
          throw new AppError(422, 'راجع البيانات المطلوبة.', validation.errors);
        }

        const updated = {
          ...products[index],
          ...validation.value,
          updatedAt: new Date().toISOString(),
        };
        products[index] = updated;
        return { result: updated };
      });
    },

    async deleteProduct(id) {
      if (!id) throw new AppError(400, 'المنتج غير محدد.');

      return mutate((products) => {
        const index = products.findIndex((product) => product.id === id);
        if (index === -1) {
          throw new AppError(404, 'المنتج مش موجود، يمكن اتمسح بالفعل.');
        }
        const [removed] = products.splice(index, 1);
        return { result: removed };
      });
    },
  };
}

export async function routeProductRequest(service, { method = 'GET', id = null, body = null } = {}) {
  try {
    switch (method) {
      case 'GET': {
        if (id) {
          return { status: 405, body: { error: 'الطريقة غير مدعومة.' } };
        }
        const products = await service.listProducts();
        return { status: 200, body: { products } };
      }
      case 'POST': {
        const product = await service.createProduct(body);
        return { status: 201, body: { product } };
      }
      case 'PATCH':
      case 'PUT': {
        const product = await service.updateProduct(id, body);
        return { status: 200, body: { product } };
      }
      case 'DELETE': {
        const product = await service.deleteProduct(id);
        return { status: 200, body: { ok: true, id: product.id } };
      }
      default:
        return { status: 405, body: { error: 'الطريقة غير مدعومة.' } };
    }
  } catch (error) {
    if (error instanceof AppError) {
      return {
        status: error.status,
        body: {
          error: error.message,
          ...(error.errors ? { errors: error.errors } : {}),
        },
      };
    }

    console.error('Product API error:', error);
    return {
      status: 500,
      body: { error: 'حصلت مشكلة غير متوقعة. جرّب تاني بعد شوية.' },
    };
  }
}
