import fs from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { SEED_PRODUCTS } from '../shared/seed-products.js';

const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const sourcePath = process.argv[2];

if (!url || !serviceKey) {
  console.error(
    'محتاج SUPABASE_URL (أو VITE_SUPABASE_URL) و SUPABASE_SERVICE_ROLE_KEY في ملف .env الأول.',
  );
  process.exit(1);
}

let products = SEED_PRODUCTS;
if (sourcePath) {
  const parsed = JSON.parse(await fs.readFile(sourcePath, 'utf8'));
  products = Array.isArray(parsed) ? parsed : parsed?.products;
  if (!Array.isArray(products)) {
    console.error(`الملف ${sourcePath} لازم يكون فيه مصفوفة products.`);
    process.exit(1);
  }
}

const fallbackNow = new Date().toISOString();
// The built-in seed list is stored in catalog order; give every seed row the
// same timestamp so that `created_at desc, id asc` keeps them in that order.
const seedCreatedAt = !sourcePath ? (SEED_PRODUCTS[0]?.createdAt ?? fallbackNow) : null;
const rows = products.map((product) => {
  const createdAt = seedCreatedAt ?? product.createdAt ?? product.created_at ?? fallbackNow;
  return {
    id: product.id,
    name: product.name,
    code: product.code,
    section: product.section,
    category: product.category,
    keywords: Array.isArray(product.keywords) ? product.keywords : [],
    created_at: createdAt,
    updated_at: product.updatedAt ?? product.updated_at ?? createdAt,
  };
});

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CHUNK_SIZE = 100;
let saved = 0;
for (let start = 0; start < rows.length; start += CHUNK_SIZE) {
  const chunk = rows.slice(start, start + CHUNK_SIZE);
  const { error } = await supabase.from('products').upsert(chunk, { onConflict: 'id' });
  if (error) {
    console.error(`فشل رفع المنتجات (${start + 1}-${start + chunk.length}):`, error.message);
    process.exit(1);
  }
  saved += chunk.length;
  console.log(`تم حفظ ${saved}/${rows.length} منتج`);
}

console.log(`خلصت: ${saved} منتج متسجلين في Supabase.`);
