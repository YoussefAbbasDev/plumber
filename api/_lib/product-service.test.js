import { describe, expect, it } from 'vitest';
import { SEED_PRODUCTS } from '../../shared/seed-products.js';
import { createProductService, routeProductRequest } from './product-service.js';

const validInput = {
  name: 'منتج اختبار',
  code: '9001',
  section: 'plumbing',
  category: 'pipes',
  keywords: 'تجربة، test',
};

function createMemoryStore(initial = null, { onForcedConflict } = {}) {
  let raw = initial ? JSON.stringify(initial) : null;
  let revision = 0;
  let forcedConflicts = 0;
  const writes = [];

  return {
    writes,
    forceConflicts(count) {
      forcedConflicts = count;
    },
    async read() {
      if (raw == null) return null;
      return { data: JSON.parse(raw), raw, etag: `rev-${revision}` };
    },
    async createInitial(data) {
      if (raw != null) return null;
      raw = JSON.stringify(data);
      revision += 1;
      return { data, raw, etag: `rev-${revision}` };
    },
    async write(data, { etag: expectedEtag, previousRaw }) {
      writes.push({ previousRaw });
      if (forcedConflicts > 0) {
        forcedConflicts -= 1;
        // Simulate another writer committing a change before this write lands.
        // Without a hook the stored content stays the same but its ETag moves on.
        if (onForcedConflict) {
          raw = JSON.stringify(onForcedConflict(JSON.parse(raw)));
        }
        revision += 1;
        return null;
      }
      if (raw == null || expectedEtag !== `rev-${revision}`) return null;
      raw = JSON.stringify(data);
      revision += 1;
      return { data, raw, etag: `rev-${revision}` };
    },
  };
}

describe('product service', () => {
  it('seeds the catalog on first read when the store is empty', async () => {
    const store = createMemoryStore();
    const service = createProductService(store);

    const products = await service.listProducts();

    expect(products).toHaveLength(SEED_PRODUCTS.length);
    expect(SEED_PRODUCTS).toHaveLength(359);
    expect(products.map((product) => product.code)).toEqual(
      SEED_PRODUCTS.map((product) => product.code),
    );
    expect(products.find((product) => product.name === 'خلاط ليزر')?.code).toBe('5011001');
    expect(products.find((product) => product.name === 'حنفية غلاية شاي')?.code).toBe('5011001');
    expect(store.writes).toHaveLength(0);
  });

  it('reads an existing catalog without re-seeding it', async () => {
    const existing = {
      version: 1,
      products: [
        {
          ...SEED_PRODUCTS[0],
          id: 'only-one',
          name: 'منتج محفوظ',
        },
      ],
    };
    const service = createProductService(createMemoryStore(existing));

    const products = await service.listProducts();

    expect(products).toHaveLength(1);
    expect(products[0].name).toBe('منتج محفوظ');
  });

  it('creates a product at the top with normalized data and ignores extra fields', async () => {
    const service = createProductService(createMemoryStore());

    const created = await service.createProduct({
      ...validInput,
      name: '  منتج   اختبار ',
      code: ' ٩٠٠١ ',
      extra: 'ignored',
    });

    expect(created).toMatchObject({
      name: 'منتج اختبار',
      code: '9001',
      section: 'plumbing',
      category: 'pipes',
      keywords: ['تجربة', 'test'],
    });
    expect(created.id).toEqual(expect.any(String));
    expect(created.createdAt).toBe(created.updatedAt);
    expect(created.extra).toBeUndefined();

    const products = await service.listProducts();
    expect(products[0].id).toBe(created.id);
    expect(products).toHaveLength(SEED_PRODUCTS.length + 1);
    // Seeding is cloned, so the exported seed constants stay untouched.
    expect(SEED_PRODUCTS).toHaveLength(359);
    expect(SEED_PRODUCTS.every((product) => product.section === 'plumbing')).toBe(true);
  });

  it('allows duplicate codes because the source catalog reuses codes on distinct products', async () => {
    const service = createProductService(createMemoryStore());
    const seededCopies = (await service.listProducts()).filter(
      (product) => product.code === '5011001',
    );
    expect(seededCopies).toHaveLength(2);

    const created = await service.createProduct({ ...validInput, code: '5011001' });
    expect(created.code).toBe('5011001');

    const withArabicDigits = await service.createProduct({
      ...validInput,
      name: 'منتج تاني',
      code: '٩٠٠١',
    });
    const withLatinDigits = await service.createProduct({
      ...validInput,
      name: 'منتج تالت',
      code: '900١',
    });
    expect(withArabicDigits.code).toBe('9001');
    expect(withLatinDigits.code).toBe('9001');

    const products = await service.listProducts();
    expect(products.filter((product) => product.code === '5011001')).toHaveLength(3);
    expect(products.filter((product) => product.code === '9001')).toHaveLength(2);
  });

  it('rejects missing fields and categories that do not belong to the section', async () => {
    const service = createProductService(createMemoryStore());

    await expect(
      service.createProduct({ name: ' ', code: '', section: 'plumbing', category: 'tools' }),
    ).rejects.toMatchObject({
      status: 422,
      errors: {
        name: expect.any(String),
        code: expect.any(String),
        category: expect.any(String),
      },
    });

    await expect(
      service.createProduct({ ...validInput, section: 'unknown' }),
    ).rejects.toMatchObject({
      status: 422,
      errors: { section: expect.any(String), category: expect.any(String) },
    });

    await expect(
      service.createProduct({ ...validInput, category: 'drinks' }),
    ).rejects.toMatchObject({
      status: 422,
      errors: { category: expect.any(String) },
    });

    await expect(
      service.createProduct({ ...validInput, code: 'has space' }),
    ).rejects.toMatchObject({
      status: 422,
      errors: { code: expect.any(String) },
    });
  });

  it('updates a product, keeps its identity, and allows keeping its own code', async () => {
    const service = createProductService(createMemoryStore());
    const created = await service.createProduct(validInput);

    const updated = await service.updateProduct(created.id, {
      name: 'منتج بعد التعديل',
      code: '9001',
      section: 'plumbing',
      category: 'valves',
      keywords: ['مسحوق'],
    });

    expect(updated).toMatchObject({
      id: created.id,
      name: 'منتج بعد التعديل',
      code: '9001',
      section: 'plumbing',
      category: 'valves',
      keywords: ['مسحوق'],
      createdAt: created.createdAt,
      updatedAt: expect.any(String),
    });

    const products = await service.listProducts();
    expect(products).toHaveLength(SEED_PRODUCTS.length + 1);
    expect(products.find((product) => product.id === created.id)?.name).toBe(
      'منتج بعد التعديل',
    );

    await expect(service.updateProduct('missing-id', validInput)).rejects.toMatchObject({
      status: 404,
    });
    await expect(service.updateProduct(null, validInput)).rejects.toMatchObject({
      status: 400,
    });
  });

  it('allows changing a product to a code that another product already uses', async () => {
    const service = createProductService(createMemoryStore());
    const created = await service.createProduct(validInput);

    const updated = await service.updateProduct(created.id, {
      ...validInput,
      code: '5011001',
    });

    expect(updated.code).toBe('5011001');
    const products = await service.listProducts();
    expect(products.filter((product) => product.code === '5011001')).toHaveLength(3);
  });

  it('lets either of two seeded products that share a code be edited independently', async () => {
    const service = createProductService(createMemoryStore());
    const shared = (await service.listProducts()).filter(
      (product) => product.code === '5011001',
    );
    expect(shared).toHaveLength(2);

    const updated = await service.updateProduct(shared[0].id, {
      name: `${shared[0].name} معدل`,
      code: shared[0].code,
      section: 'plumbing',
      category: 'valves',
      keywords: [],
    });

    expect(updated).toMatchObject({
      id: shared[0].id,
      name: `${shared[0].name} معدل`,
      code: '5011001',
    });
    const other = (await service.listProducts()).find(
      (product) => product.id === shared[1].id,
    );
    expect(other).toMatchObject({ name: shared[1].name, code: '5011001' });
  });

  it('deletes a product and reports a missing one with 404', async () => {
    const service = createProductService(createMemoryStore());
    const created = await service.createProduct(validInput);

    const removed = await service.deleteProduct(created.id);
    expect(removed.id).toBe(created.id);

    const products = await service.listProducts();
    expect(products.some((product) => product.id === created.id)).toBe(false);
    expect(products).toHaveLength(SEED_PRODUCTS.length);

    await expect(service.deleteProduct(created.id)).rejects.toMatchObject({ status: 404 });
    await expect(service.deleteProduct('')).rejects.toMatchObject({ status: 400 });
  });

  it('enforces the maximum catalog size', async () => {
    const service = createProductService(createMemoryStore(), {
      maxProducts: SEED_PRODUCTS.length,
    });

    await expect(service.createProduct(validInput)).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining(String(SEED_PRODUCTS.length)),
    });
  });

  it('retries on a write conflict and applies the change to the latest catalog', async () => {
    let concurrentProduct = null;
    const store = createMemoryStore(null, {
      onForcedConflict(data) {
        concurrentProduct = {
          ...SEED_PRODUCTS[0],
          id: 'concurrent-product',
          name: 'منتج متزامن',
          code: '8888',
        };
        return { ...data, products: [concurrentProduct, ...data.products] };
      },
    });
    const service = createProductService(store);
    store.forceConflicts(1);

    const created = await service.createProduct(validInput);

    expect(store.writes).toHaveLength(2);
    const products = await service.listProducts();
    expect(products.some((product) => product.id === created.id)).toBe(true);
    expect(products.some((product) => product.id === concurrentProduct.id)).toBe(true);
    expect(products).toHaveLength(SEED_PRODUCTS.length + 2);
  });

  it('retries after a concurrent write even when both products share a code', async () => {
    const store = createMemoryStore(null, {
      onForcedConflict(data) {
        return {
          ...data,
          products: [
            { ...SEED_PRODUCTS[0], id: 'concurrent-product', name: 'منتج متزامن', code: '9001' },
            ...data.products,
          ],
        };
      },
    });
    const service = createProductService(store);
    store.forceConflicts(1);

    const created = await service.createProduct(validInput);

    expect(store.writes).toHaveLength(2);
    const products = await service.listProducts();
    expect(products.filter((product) => product.code === '9001')).toHaveLength(2);
    expect(products.some((product) => product.id === created.id)).toBe(true);
    expect(products.some((product) => product.id === 'concurrent-product')).toBe(true);
    expect(products).toHaveLength(SEED_PRODUCTS.length + 2);
  });

  it('gives up with 409 after exhausting retries', async () => {
    const store = createMemoryStore();
    const service = createProductService(store, { maxRetries: 3 });
    store.forceConflicts(Number.POSITIVE_INFINITY);

    await expect(service.createProduct(validInput)).rejects.toMatchObject({
      status: 409,
    });
    expect(store.writes).toHaveLength(3);
  });

  it('reports corrupted stored data as a 500 without overwriting it', async () => {
    const store = createMemoryStore({ version: 1, products: 'not-an-array' });
    const service = createProductService(store);

    await expect(service.listProducts()).rejects.toMatchObject({ status: 500 });
    expect(store.writes).toHaveLength(0);
  });
});

describe('routeProductRequest', () => {
  function makeService() {
    return createProductService(createMemoryStore());
  }

  it('handles the full CRUD cycle', async () => {
    const service = makeService();

    const list = await routeProductRequest(service, { method: 'GET' });
    expect(list.status).toBe(200);
    expect(list.body.products).toHaveLength(SEED_PRODUCTS.length);

    const created = await routeProductRequest(service, {
      method: 'POST',
      body: validInput,
    });
    expect(created.status).toBe(201);
    expect(created.body.product.code).toBe('9001');

    const id = created.body.product.id;

    const updated = await routeProductRequest(service, {
      method: 'PATCH',
      id,
      body: { ...validInput, name: 'بعد التعديل' },
    });
    expect(updated.status).toBe(200);
    expect(updated.body.product.name).toBe('بعد التعديل');

    const replaced = await routeProductRequest(service, {
      method: 'PUT',
      id,
      body: { ...validInput, name: 'استبدال' },
    });
    expect(replaced.status).toBe(200);
    expect(replaced.body.product.name).toBe('استبدال');

    const removed = await routeProductRequest(service, { method: 'DELETE', id });
    expect(removed.status).toBe(200);
    expect(removed.body).toEqual({ ok: true, id });

    const removedAgain = await routeProductRequest(service, { method: 'DELETE', id });
    expect(removedAgain.status).toBe(404);
    expect(removedAgain.body.error).toEqual(expect.any(String));
  });

  it('returns 405 for unsupported methods and for GET on a single product', async () => {
    const service = makeService();

    const put = await routeProductRequest(service, { method: 'OPTIONS' });
    expect(put.status).toBe(405);

    const getOne = await routeProductRequest(service, { method: 'GET', id: 'seed-001' });
    expect(getOne.status).toBe(405);
  });

  it('returns field errors for invalid input and 400 when an id is missing', async () => {
    const service = makeService();

    const invalid = await routeProductRequest(service, {
      method: 'POST',
      body: { ...validInput, code: 'كود بمسافات' },
    });
    expect(invalid.status).toBe(422);
    expect(invalid.body.error).toEqual(expect.any(String));
    expect(invalid.body.errors.code).toEqual(expect.any(String));

    const noId = await routeProductRequest(service, {
      method: 'PATCH',
      body: validInput,
    });
    expect(noId.status).toBe(400);
  });
});
