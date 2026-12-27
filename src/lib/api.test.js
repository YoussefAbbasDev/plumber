import { describe, expect, it } from 'vitest';
import { ApiError, createProductApi } from './api.js';

const validInput = {
  name: 'منتج اختبار',
  code: '9001',
  section: 'plumbing',
  category: 'pipes',
  keywords: 'تجربة، test',
};

const dbRow = {
  id: 'row-1',
  name: 'منتج اختبار',
  code: '9001',
  section: 'plumbing',
  category: 'pipes',
  keywords: ['تجربة', 'test'],
  created_at: '2026-02-01T10:00:00.000Z',
  updated_at: '2026-02-01T10:00:00.000Z',
};

function createFakeSupabase(results) {
  const calls = [];
  const queue = Array.isArray(results) ? [...results] : [results];
  let index = 0;
  const nextResult = () => {
    if (index < queue.length) return queue[index++];
    return queue[queue.length - 1];
  };
  const query = {};

  for (const method of ['select', 'order', 'insert', 'update', 'delete', 'eq']) {
    query[method] = (...args) => {
      calls.push([method, ...args]);
      return query;
    };
  }

  query.single = () => {
    calls.push(['single']);
    return Promise.resolve(nextResult());
  };
  query.maybeSingle = () => {
    calls.push(['maybeSingle']);
    return Promise.resolve(nextResult());
  };
  query.then = (resolve, reject) => Promise.resolve(nextResult()).then(resolve, reject);

  const client = {
    from(table) {
      calls.push(['from', table]);
      return query;
    },
  };

  return { client, calls };
}

describe('products API with Supabase', () => {
  it('fetches products and maps database rows to the UI shape', async () => {
    const { client, calls } = createFakeSupabase({
      data: [{ ...dbRow, keywords: null }],
      error: null,
    });

    const products = await createProductApi(client).fetchProducts();

    expect(products).toEqual([
      {
        id: 'row-1',
        name: 'منتج اختبار',
        code: '9001',
        section: 'plumbing',
        category: 'pipes',
        keywords: [],
        createdAt: '2026-02-01T10:00:00.000Z',
        updatedAt: '2026-02-01T10:00:00.000Z',
      },
    ]);
    expect(calls).toContainEqual(['from', 'products']);
    expect(calls).toContainEqual(['order', 'created_at', { ascending: false }]);
    expect(calls).toContainEqual(['order', 'id', { ascending: true }]);
  });

  it('normalizes input and inserts only the allowed columns', async () => {
    const { client, calls } = createFakeSupabase({ data: dbRow, error: null });

    const created = await createProductApi(client).createProduct({
      ...validInput,
      name: '  منتج   اختبار ',
      code: ' ٩٠٠١ ',
      extra: 'ignored',
    });

    const insert = calls.find(([method]) => method === 'insert');
    expect(insert[1]).toMatchObject({
      name: 'منتج اختبار',
      code: '9001',
      section: 'plumbing',
      category: 'pipes',
      keywords: ['تجربة', 'test'],
    });
    expect(insert[1].extra).toBeUndefined();
    expect(insert[1].created_at).toEqual(insert[1].updated_at);
    expect(created).toMatchObject({ id: 'row-1', code: '9001', keywords: ['تجربة', 'test'] });
  });

  it('rejects invalid input before touching the database', async () => {
    const { client, calls } = createFakeSupabase({ data: null, error: null });

    await expect(
      createProductApi(client).createProduct({
        name: ' ',
        code: '',
        section: 'plumbing',
        category: 'tools',
      }),
    ).rejects.toMatchObject({
      status: 422,
      errors: {
        name: expect.any(String),
        code: expect.any(String),
        category: expect.any(String),
      },
    });

    await expect(
      createProductApi(client).createProduct({ ...validInput, code: 'has space' }),
    ).rejects.toMatchObject({ status: 422, errors: { code: expect.any(String) } });

    expect(calls).toHaveLength(0);
  });

  it('translates row-level security errors into a clear Arabic message', async () => {
    const { client } = createFakeSupabase({
      data: null,
      error: {
        code: '42501',
        status: 403,
        message: 'new row violates row-level security policy for table "products"',
      },
    });

    await expect(createProductApi(client).createProduct(validInput)).rejects.toMatchObject({
      status: 403,
      message: expect.stringContaining('سجّل الدخول'),
    });
  });

  it('explains how to create the table when it is missing', async () => {
    const { client } = createFakeSupabase({
      data: null,
      error: { code: '42P01', message: 'relation "public.products" does not exist' },
    });

    await expect(createProductApi(client).fetchProducts()).rejects.toMatchObject({
      status: 500,
      message: expect.stringContaining('supabase/schema.sql'),
    });
  });

  it('reports the catalog limit error from the database trigger', async () => {
    const { client } = createFakeSupabase({
      data: null,
      error: { code: 'P0001', message: 'catalog_limit_reached' },
    });

    const error = await createProductApi(client)
      .createProduct(validInput)
      .catch((err) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.message).toContain('2000');
  });

  it('updates a product by id and reports a missing row as 404', async () => {
    const { client, calls } = createFakeSupabase({
      data: { ...dbRow, name: 'منتج بعد التعديل' },
      error: null,
    });

    const updated = await createProductApi(client).updateProduct('row-1', {
      ...validInput,
      name: 'منتج بعد التعديل',
    });

    expect(updated.name).toBe('منتج بعد التعديل');
    expect(calls).toContainEqual(['eq', 'id', 'row-1']);
    const update = calls.find(([method]) => method === 'update');
    expect(update[1]).toMatchObject({ name: 'منتج بعد التعديل', code: '9001' });
    expect(update[1].updated_at).toEqual(expect.any(String));

    const missing = createFakeSupabase({ data: null, error: null });
    await expect(
      createProductApi(missing.client).updateProduct('missing-id', validInput),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('blocks adding a duplicate name and returns the existing product', async () => {
    const existingRow = { ...dbRow, id: 'row-existing', code: '9002' };
    const { client, calls } = createFakeSupabase([
      { data: [existingRow], error: null },
      { data: null, error: null },
    ]);

    const error = await createProductApi(client)
      .createProduct({ ...validInput, name: '  منتج   اختبار ', code: '9003' })
      .catch((err) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.message).toContain('الصنف موجود بالفعل');
    expect(error.errors.name).toEqual(expect.any(String));
    expect(error.errors.code).toBeUndefined();
    expect(error.duplicates).toHaveLength(1);
    expect(error.duplicates[0].product).toMatchObject({
      id: 'row-existing',
      name: 'منتج اختبار',
      code: '9002',
    });
    expect(error.duplicates[0].reasons).toEqual(['name']);
    expect(calls.some(([method]) => method === 'insert')).toBe(false);
  });

  it('blocks adding a duplicate code (including Arabic digits) and returns the existing product', async () => {
    const existingRow = { ...dbRow, id: 'row-existing' };
    const { client, calls } = createFakeSupabase([
      { data: [existingRow], error: null },
      { data: null, error: null },
    ]);

    const error = await createProductApi(client)
      .createProduct({ ...validInput, name: 'منتج جديد', code: ' ٩٠٠١ ' })
      .catch((err) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.message).toContain('الصنف موجود بالفعل');
    expect(error.errors.code).toEqual(expect.any(String));
    expect(error.errors.name).toBeUndefined();
    expect(error.duplicates).toHaveLength(1);
    expect(error.duplicates[0].product).toMatchObject({
      id: 'row-existing',
      name: 'منتج اختبار',
      code: '9001',
    });
    expect(error.duplicates[0].reasons).toEqual(['code']);
    expect(calls.some(([method]) => method === 'insert')).toBe(false);
  });

  it('reports both the matching name and the matching code when they belong to different products', async () => {
    const sameNameRow = { ...dbRow, id: 'row-name', code: '1111' };
    const sameCodeRow = { ...dbRow, id: 'row-code', name: 'صنف تاني', code: '9001' };
    const { client, calls } = createFakeSupabase([
      { data: [sameNameRow, sameCodeRow], error: null },
      { data: null, error: null },
    ]);

    const error = await createProductApi(client)
      .createProduct({ ...validInput, name: 'منتج اختبار', code: '9001' })
      .catch((err) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.errors.name).toContain('منتج اختبار');
    expect(error.errors.code).toContain('صنف تاني');
    expect(error.duplicates).toHaveLength(2);
    expect(error.duplicates[0].product.id).toBe('row-name');
    expect(error.duplicates[0].reasons).toEqual(['name']);
    expect(error.duplicates[1].product.id).toBe('row-code');
    expect(error.duplicates[1].reasons).toEqual(['code']);
    expect(calls.some(([method]) => method === 'insert')).toBe(false);
  });

  it('blocks changing a product name or code to one that already exists', async () => {
    const otherRow = { ...dbRow, id: 'row-2', name: 'صنف تاني', code: '9002' };

    const nameConflict = createFakeSupabase([
      { data: [dbRow, otherRow], error: null },
      { data: null, error: null },
    ]);
    const nameError = await createProductApi(nameConflict.client)
      .updateProduct('row-1', { ...validInput, name: 'صنف تاني' })
      .catch((err) => err);

    expect(nameError).toBeInstanceOf(ApiError);
    expect(nameError.status).toBe(409);
    expect(nameError.duplicates).toEqual([
      { product: expect.objectContaining({ id: 'row-2' }), reasons: ['name'] },
    ]);
    expect(nameConflict.calls.some(([method]) => method === 'update')).toBe(false);

    const codeConflict = createFakeSupabase([
      { data: [dbRow, otherRow], error: null },
      { data: null, error: null },
    ]);
    const codeError = await createProductApi(codeConflict.client)
      .updateProduct('row-1', { ...validInput, code: '9002' })
      .catch((err) => err);

    expect(codeError).toBeInstanceOf(ApiError);
    expect(codeError.status).toBe(409);
    expect(codeError.duplicates).toEqual([
      { product: expect.objectContaining({ id: 'row-2' }), reasons: ['code'] },
    ]);
    expect(codeConflict.calls.some(([method]) => method === 'update')).toBe(false);
  });

  it('allows updating a product without changing its own name or code, even if it is a legacy duplicate', async () => {
    const legacyDuplicate = { ...dbRow, id: 'row-2' };
    const updatedRow = { ...dbRow, category: 'valves' };
    const { client, calls } = createFakeSupabase([
      { data: [dbRow, legacyDuplicate], error: null },
      { data: updatedRow, error: null },
    ]);

    const updated = await createProductApi(client).updateProduct('row-1', {
      ...validInput,
      category: 'valves',
    });

    expect(updated).toMatchObject({ id: 'row-1', category: 'valves' });
    expect(calls).toContainEqual(['eq', 'id', 'row-1']);
    expect(calls.some(([method]) => method === 'update')).toBe(true);
  });

  it('deletes a product by id and reports a missing row as 404', async () => {
    const { client, calls } = createFakeSupabase({ data: [{ id: 'row-1' }], error: null });

    const removedId = await createProductApi(client).deleteProduct('row-1');

    expect(removedId).toBe('row-1');
    expect(calls).toContainEqual(['from', 'products']);
    expect(calls).toContainEqual(['eq', 'id', 'row-1']);
    expect(calls).toContainEqual(['select', 'id']);

    const missing = createFakeSupabase({ data: [], error: null });
    await expect(
      createProductApi(missing.client).deleteProduct('row-1'),
    ).rejects.toMatchObject({ status: 404 });
  });
});
