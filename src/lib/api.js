import { PRODUCT_LIMITS } from '../../shared/catalog.js';
import { validateProductInput } from '../../shared/validation.js';
import { getSupabase, SUPABASE_CONFIG_MESSAGE } from './supabase.js';

export class ApiError extends Error {
  constructor(message, { errors = null, status = 0 } = {}) {
    super(message);
    this.name = 'ApiError';
    this.errors = errors;
    this.status = status;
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

export function createProductApi(supabase) {
  return {
    async fetchProducts() {
      const { data, error } = await supabase
        .from('products')
        .select(PRODUCT_COLUMNS)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true });

      if (error) throw translateDbError(error);
      return (data ?? []).map(mapProductRow);
    },

    async createProduct(input) {
      const value = validateInput(input);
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
