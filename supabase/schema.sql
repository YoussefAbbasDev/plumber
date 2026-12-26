-- جدول المنتجات + صلاحيات القراءة والكتابة على Supabase
-- شغّل الملف كله مرة واحدة من SQL Editor في لوحة تحكم Supabase.

create table if not exists public.products (
  id text primary key default gen_random_uuid()::text,
  name text not null check (char_length(name) between 2 and 60),
  code text not null check (char_length(code) between 1 and 20),
  section text not null,
  category text not null,
  keywords text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_created_at_idx on public.products (created_at desc, id);
create index if not exists products_code_idx on public.products (code);
create index if not exists products_section_category_idx on public.products (section, category);

-- حد أقصى 2000 منتج (نفس الحد الموجود في shared/catalog.js)
create or replace function public.enforce_products_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.products) >= 2000 then
    raise exception 'catalog_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists products_limit on public.products;
create trigger products_limit
before insert on public.products
for each row execute function public.enforce_products_limit();

-- Row Level Security: القراءة للكل، والكتابة للمستخدمين المسجّلين بس
alter table public.products enable row level security;

drop policy if exists "products are readable by everyone" on public.products;
create policy "products are readable by everyone"
on public.products
for select
to anon, authenticated
using (true);

drop policy if exists "authenticated can insert products" on public.products;
create policy "authenticated can insert products"
on public.products
for insert
to authenticated
with check (true);

drop policy if exists "authenticated can update products" on public.products;
create policy "authenticated can update products"
on public.products
for update
to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can delete products" on public.products;
create policy "authenticated can delete products"
on public.products
for delete
to authenticated
using (true);

-- Grants صريحة لـ Data API (مطلوبة لو الجدول اتعمل من migration أو الصلاحيات الافتراضية مش متظبطة)
grant usage on schema public to anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;
grant all on table public.products to service_role;
