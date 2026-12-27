import { PRODUCT_LIMITS } from '../../shared/catalog.js';
import {
  findProductDuplicates,
  normalizeCodeKey,
  normalizeNameKey,
  validateProductInput,
} from '../../shared/validation.js';
import { getSupabase, SUPABASE_CONFIG_MESSAGE } from './supabase.js';

export class ApiError extends Error {
  constructor(message, { errors = null, status = 0, duplicates = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.errors = errors;
    this.status = status;
    this.duplicates = duplicates;
  }
}

const PRODUCT_COLUMNS = 'id, name, code, section, category, keywords, created_at, updated_at';

export function mapProductRow(row) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    section: row.section,
    category: row.category,
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function translateDbError(error) {
  const code = error?.code ?? '';
  const message = String(error?.message ?? '');

  if (code === '42P01' || /could not find the table|relation .*products.* does not exist/i.test(message)) {
    return new ApiError(
      'جدول المنتجات مش موجود في Supabase. نفّذ ملف supabase/schema.sql من SQL Editor.',
      { status: 500 },
    );
  }

  if (code === '42501' || /row-level security/i.test(message)) {
    if (/permission denied/i.test(message)) {
      return new ApiError(
        'مفيش صلاحية للوصول لجدول المنتجات. نفّذ ملف supabase/schema.sql من SQL Editor.',
        { status: 403 },
      );
    }
    return new ApiError('مش مسموح بالتعديل. سجّل الدخول بحساب المسؤول الأول.', {
      status: 403,
    });
  }

  if (code === 'P0001' && message.includes('catalog_limit_reached')) {
    return new ApiError(`وصلنا للحد الأقصى (${PRODUCT_LIMITS.maxProducts} منتج).`, {
      status: 400,
    });
  }

  if (code === 'PGRST116') {
    return new ApiError('المنتج مش موجود، يمكن اتمسح بالفعل.', { status: 404 });
  }

  if (code === '23514') {
    return new ApiError('البيانات مش مطابقة لشروط الجدول.', { status: 422 });
  }

  if (!code && /failed to fetch|network|load failed/i.test(message)) {
    return new ApiError('مش قادر أوصل للسيرفر. اتأكد من الاتصال وجرّب تاني.', {
      status: 0,
    });
  }

  if (error?.status === 401 || error?.status === 403) {
    return new ApiError('مش مسموح بالتعديل. سجّل الدخول بحساب المسؤول الأول.', {
      status: error.status,
    });
  }

  console.error('Supabase products request failed:', error);
  return new ApiError('حصلت مشكلة في الاتصال بقاعدة البيانات. جرّب تاني.', {
    status: typeof error?.status === 'number' ? error.status : 500,
  });
}

function validateInput(input) {
  const validation = validateProductInput(input);
  if (!validation.ok) {
    throw new ApiError('راجع البيانات المطلوبة.', {
      status: 422,
      errors: validation.errors,
    });
  }
  return validation.value;
}

function buildDuplicateError(matches) {
  const errors = {};
  let nameMatch = null;
  let codeMatch = null;

  for (const match of matches) {
    if (match.reasons.includes('name') && !nameMatch) nameMatch = match.product;
    if (match.reasons.includes('code') && !codeMatch) codeMatch = match.product;
  }

  if (nameMatch) {
    errors.name = `فيه صنف تاني بنفس الاسم: «${nameMatch.name}» (كود ${nameMatch.code}).`;
  }
  if (codeMatch) {
    errors.code = `فيه صنف تاني بنفس الكود: «${codeMatch.name}» (كود ${codeMatch.code}).`;
  }

  const first = matches[0].product;
  let message;
  if (nameMatch && codeMatch && nameMatch.id !== codeMatch.id) {
    message = `الصنف موجود بالفعل: «${nameMatch.name}» بنفس الاسم، و«${codeMatch.name}» بنفس الكود.`;
  } else if (nameMatch && codeMatch) {
    message = `الصنف موجود بالفعل بنفس الاسم والكود: «${first.name}» بكود ${first.code}.`;
  } else if (nameMatch) {
    message = `الصنف موجود بالفعل بنفس الاسم: «${nameMatch.name}» بكود ${nameMatch.code}.`;
  } else {
    message = `الصنف موجود بالفعل بنفس الكود: «${codeMatch.name}» بكود ${codeMatch.code}.`;
  }

  return new ApiError(message, {
    status: 409,
    errors,
    duplicates: matches,
  });
}

export function createProductApi(supabase) {
  async function listProducts() {
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_COLUMNS)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true });

    if (error) throw translateDbError(error);
    return Array.isArray(data) ? data.map(mapProductRow) : [];
  }

  async function assertNoDuplicates(products, value, options) {
    const matches = findProductDuplicates(products, value, options);
    if (matches.length > 0) throw buildDuplicateError(matches);
  }

  return {
    async fetchProducts() {
      return listProducts();
    },

    async createProduct(input) {
      const value = validateInput(input);
      const products = await listProducts();
      await assertNoDuplicates(products, value);

      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('products')
        .insert({
          ...value,
          created_at: now,
          updated_at: now,
        })
        .select(PRODUCT_COLUMNS)
        .single();

      if (error) throw translateDbError(error);
      return mapProductRow(data);
    },

    async updateProduct(id, input) {
      if (!id) throw new ApiError('المنتج غير محدد.', { status: 400 });
      const value = validateInput(input);
      const products = await listProducts();
      const current = products.find((product) => product.id === id);

      // Only reject duplicates for a name/code that is actually being changed,
      // so legacy duplicate rows can still have their other fields edited.
      if (current) {
        const checkName = normalizeNameKey(value.name) !== normalizeNameKey(current.name);
        const checkCode = normalizeCodeKey(value.code) !== normalizeCodeKey(current.code);
        if (checkName || checkCode) {
          await assertNoDuplicates(products, value, {
            excludeId: id,
            checkName,
            checkCode,
          });
        }
      }

      const { data, error } = await supabase
        .from('products')
        .update({
          ...value,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select(PRODUCT_COLUMNS)
        .maybeSingle();

      if (error) throw translateDbError(error);
      if (!data) throw new ApiError('المنتج مش موجود، يمكن اتمسح بالفعل.', { status: 404 });
      return mapProductRow(data);
    },

    async deleteProduct(id) {
      if (!id) throw new ApiError('المنتج غير محدد.', { status: 400 });

      const { data, error } = await supabase
        .from('products')
        .delete()
        .eq('id', id)
        .select('id');

      if (error) throw translateDbError(error);
      if (!data || data.length === 0) {
        throw new ApiError('المنتج مش موجود، يمكن اتمسح بالفعل.', { status: 404 });
      }
      return data[0].id;
    },
  };
}

async function requireClient() {
  const supabase = getSupabase();
  if (!supabase) throw new ApiError(SUPABASE_CONFIG_MESSAGE, { status: 503 });
  return supabase;
}

export async function fetchProducts() {
  return createProductApi(await requireClient()).fetchProducts();
}

export async function createProduct(input) {
  return createProductApi(await requireClient()).createProduct(input);
}

export async function updateProduct(id, input) {
  return createProductApi(await requireClient()).updateProduct(id, input);
}

export async function deleteProduct(id) {
  return createProductApi(await requireClient()).deleteProduct(id);
}
