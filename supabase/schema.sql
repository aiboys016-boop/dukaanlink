-- DukaanLink database schema
-- Run this in the Supabase SQL Editor (Project -> SQL Editor -> New query)
-- Safe to re-run: uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS where possible.

create extension if not exists "uuid-ossp";

-- 1. Businesses (the shop owner's profile)
create table if not exists businesses (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  category text,
  whatsapp_number text not null,
  slug text unique not null,
  logo_url text,
  cover_url text,
  description text,
  city text,
  address text,
  seo_title text,
  seo_description text,
  opening_hours jsonb,
  payment_qr_url text,
  upi_id text,
  payment_mode text default 'both',
  closed_today_date date,
  require_customer_whatsapp boolean default false,
  created_at timestamptz default now()
);

-- Upgrade path if you already ran an older schema
alter table businesses add column if not exists cover_url text;
alter table businesses add column if not exists description text;
alter table businesses add column if not exists city text;
alter table businesses add column if not exists address text;
alter table businesses add column if not exists seo_title text;
alter table businesses add column if not exists seo_description text;
alter table businesses add column if not exists opening_hours jsonb;
alter table businesses add column if not exists payment_qr_url text;
alter table businesses add column if not exists upi_id text;
alter table businesses add column if not exists payment_mode text default 'both';
alter table businesses add column if not exists closed_today_date date;
alter table businesses add column if not exists require_customer_whatsapp boolean default false;

-- 2. Menu / catalog items
create table if not exists menu_items (
  id uuid primary key default uuid_generate_v4(),
  business_id uuid references businesses(id) on delete cascade,
  name text not null,
  price numeric(10,2) not null,
  category text,
  description text,
  photo_url text,
  in_stock boolean default true,
  sort_order int default 0,
  quantity numeric(12,2),
  quantity_unit text,
  gst_mode text default 'no_gst', -- included | excluded | no_gst
  gst_rate numeric(5,2),
  stock_tracking_enabled boolean default false,
  alert_below numeric(12,2),
  created_at timestamptz default now()
);

alter table menu_items add column if not exists description text;
alter table menu_items add column if not exists sort_order int default 0;
alter table menu_items add column if not exists quantity numeric(12,2);
alter table menu_items add column if not exists quantity_unit text;
alter table menu_items add column if not exists gst_mode text default 'no_gst';
alter table menu_items add column if not exists gst_rate numeric(5,2);
alter table menu_items add column if not exists stock_tracking_enabled boolean default false;
alter table menu_items add column if not exists alert_below numeric(12,2);

-- Keep existing quantity-tracked items on after this column is added
update menu_items
  set stock_tracking_enabled = true
  where quantity is not null and coalesce(stock_tracking_enabled, false) = false;

-- 3. Orders (logged for the owner's dashboard; the actual order is sent via WhatsApp)
create table if not exists orders (
  id uuid primary key default uuid_generate_v4(),
  business_id uuid references businesses(id) on delete cascade,
  items jsonb not null,       -- [{name, price, qty}]
  total numeric(10,2) not null,
  customer_note text,
  customer_whatsapp text,
  customer_name text,
  status text default 'received', -- received | preparing | done | cancelled
  created_at timestamptz default now()
);

alter table orders add column if not exists customer_whatsapp text;
alter table orders add column if not exists customer_name text;

-- 4. Flagged customer numbers (owner warning only — does not block orders)
create table if not exists flagged_customers (
  id uuid primary key default uuid_generate_v4(),
  business_id uuid references businesses(id) on delete cascade not null,
  whatsapp_number text not null,
  note text,
  created_at timestamptz default now(),
  unique (business_id, whatsapp_number)
);

create index if not exists flagged_customers_business_id_idx on flagged_customers (business_id);

-- 5. Item variants (optional size / color / weight / pack options)
create table if not exists item_variants (
  id uuid primary key default uuid_generate_v4(),
  menu_item_id uuid references menu_items(id) on delete cascade not null,
  variant_type text not null, -- size | color | weight | pack_size | custom
  label text not null,
  color_hex text,
  price numeric(10,2) not null,
  in_stock boolean default true,
  sort_order int default 0
);

create index if not exists item_variants_menu_item_id_idx on item_variants (menu_item_id);

-- Indexes for public shop + SEO listing
create index if not exists businesses_slug_idx on businesses (slug);
create index if not exists menu_items_business_id_idx on menu_items (business_id);
create index if not exists orders_business_id_idx on orders (business_id);

-- Live order alerts for owners (Dashboard Realtime)
-- If this errors because it's already enabled, ignore it.
do $$
begin
  alter publication supabase_realtime add table orders;
exception
  when others then
    null;
end $$;

do $$
begin
  alter publication supabase_realtime add table menu_items;
exception
  when others then
    null;
end $$;

-- Row Level Security
alter table businesses enable row level security;
alter table menu_items enable row level security;
alter table orders enable row level security;
alter table flagged_customers enable row level security;
alter table item_variants enable row level security;

-- Policies: drop + recreate so re-running this file is safe
drop policy if exists "Owners manage own business" on businesses;
drop policy if exists "Public can read businesses" on businesses;
drop policy if exists "Owners manage own menu items" on menu_items;
drop policy if exists "Public can read menu items" on menu_items;
drop policy if exists "Public can create orders" on orders;
drop policy if exists "Owners manage own orders" on orders;
drop policy if exists "Owners update own orders" on orders;
drop policy if exists "Owners manage own flagged customers" on flagged_customers;
drop policy if exists "Owners manage own item variants" on item_variants;
drop policy if exists "Public can read item variants" on item_variants;

create policy "Owners manage own business" on businesses
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "Public can read businesses" on businesses
  for select using (true);

create policy "Owners manage own menu items" on menu_items
  for all using (
    business_id in (select id from businesses where owner_id = auth.uid())
  ) with check (
    business_id in (select id from businesses where owner_id = auth.uid())
  );

create policy "Public can read menu items" on menu_items
  for select using (true);

create policy "Public can create orders" on orders
  for insert with check (true);

create policy "Owners manage own orders" on orders
  for select using (
    business_id in (select id from businesses where owner_id = auth.uid())
  );

create policy "Owners update own orders" on orders
  for update using (
    business_id in (select id from businesses where owner_id = auth.uid())
  );

create policy "Owners manage own flagged customers" on flagged_customers
  for all using (
    business_id in (select id from businesses where owner_id = auth.uid())
  ) with check (
    business_id in (select id from businesses where owner_id = auth.uid())
  );

create policy "Owners manage own item variants" on item_variants
  for all using (
    menu_item_id in (
      select id from menu_items
      where business_id in (select id from businesses where owner_id = auth.uid())
    )
  ) with check (
    menu_item_id in (
      select id from menu_items
      where business_id in (select id from businesses where owner_id = auth.uid())
    )
  );

create policy "Public can read item variants" on item_variants
  for select using (true);

-- Storage bucket for menu photos / logos (public read)
insert into storage.buckets (id, name, public)
values ('menu-photos', 'menu-photos', true)
on conflict (id) do nothing;

drop policy if exists "Public read menu photos" on storage.objects;
drop policy if exists "Owners upload menu photos" on storage.objects;
drop policy if exists "Owners update menu photos" on storage.objects;
drop policy if exists "Owners delete menu photos" on storage.objects;

create policy "Public read menu photos" on storage.objects
  for select using (bucket_id = 'menu-photos');

create policy "Owners upload menu photos" on storage.objects
  for insert with check (
    bucket_id = 'menu-photos' and auth.role() = 'authenticated'
  );

create policy "Owners update menu photos" on storage.objects
  for update using (
    bucket_id = 'menu-photos' and auth.role() = 'authenticated'
  );

create policy "Owners delete menu photos" on storage.objects
  for delete using (
    bucket_id = 'menu-photos' and auth.role() = 'authenticated'
  );

-- ============================================================
-- Phase 8 — shop_orders (isolated from any other app's `orders`)
-- ============================================================
-- NOTE: this project is shared. The public `orders` table belongs to another
-- application, so Pitho Bazaar keeps its own table to avoid schema collisions.
create table if not exists shop_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  order_number int,
  items jsonb not null default '[]'::jsonb,
  total numeric(12,2) not null default 0,
  status text not null default 'received',
  customer_name text,
  customer_whatsapp text,
  customer_note text,
  payment_status text not null default 'unpaid',   -- unpaid | claimed | paid
  payment_ref text,
  payment_claimed_at timestamptz,
  pay_token text not null default replace(gen_random_uuid()::text, '-', ''),
  tracking_number text,
  courier_name text,
  return_note text,
  created_at timestamptz not null default now()
);

create unique index if not exists shop_orders_pay_token_key on shop_orders (pay_token);
create index if not exists shop_orders_business_idx on shop_orders (business_id, created_at desc);

-- per-shop order numbers (#1, #2, …) assigned atomically on insert
create or replace function shop_orders_assign_number() returns trigger language plpgsql as $fn$
declare next_no int;
begin
  if new.order_number is null then
    perform pg_advisory_xact_lock(hashtext(new.business_id::text));
    select coalesce(max(order_number), 0) + 1 into next_no from shop_orders where business_id = new.business_id;
    new.order_number := next_no;
  end if;
  return new;
end $fn$;

drop trigger if exists shop_orders_number_trg on shop_orders;
create trigger shop_orders_number_trg before insert on shop_orders
  for each row execute function shop_orders_assign_number();

alter table shop_orders enable row level security;

create policy "Public can place shop orders" on shop_orders for insert to anon, authenticated with check (true);
create policy "Owners read own shop orders" on shop_orders for select
  using (business_id in (select id from businesses where owner_id = auth.uid()));
create policy "Owners update own shop orders" on shop_orders for update
  using (business_id in (select id from businesses where owner_id = auth.uid()))
  with check (business_id in (select id from businesses where owner_id = auth.uid()));
create policy "Admin read shop orders" on shop_orders for select
  using (auth.jwt() ->> 'email' = 'aiboys016@gmail.com');
create policy "Admin update shop orders" on shop_orders for update
  using (auth.jwt() ->> 'email' = 'aiboys016@gmail.com')
  with check (auth.jwt() ->> 'email' = 'aiboys016@gmail.com');

-- buyer-facing pay page reads limited fields through these (no direct table access)
create or replace function order_pay_info(p_token text) returns json
  language plpgsql security definer set search_path = public as $fn$
declare r record;
begin
  select o.id, o.order_number, o.total, o.payment_status, o.created_at, o.items,
         b.name as business_name, b.upi_id, b.whatsapp_number, b.slug, b.city
    into r
  from shop_orders o join businesses b on b.id = o.business_id
  where o.pay_token = p_token limit 1;
  if not found then return null; end if;
  return json_build_object('order_id', r.id, 'order_number', r.order_number, 'total', r.total,
    'payment_status', r.payment_status, 'business_name', r.business_name, 'upi_id', r.upi_id,
    'whatsapp_number', r.whatsapp_number, 'slug', r.slug, 'city', r.city,
    'items', r.items, 'created_at', r.created_at);
end $fn$;

create or replace function claim_payment(p_token text, p_ref text default null) returns json
  language plpgsql security definer set search_path = public as $fn$
declare r record;
begin
  update shop_orders
     set payment_status = 'claimed',
         payment_ref = coalesce(nullif(trim(p_ref), ''), payment_ref),
         payment_claimed_at = now()
   where pay_token = p_token and payment_status = 'unpaid'
  returning id, order_number, payment_status into r;
  if r.id is null then return json_build_object('ok', false); end if;
  return json_build_object('ok', true, 'order_number', r.order_number, 'payment_status', r.payment_status);
end $fn$;

grant execute on function order_pay_info(text) to anon, authenticated;
grant execute on function claim_payment(text, text) to anon, authenticated;

-- menu_items: strike price for the % OFF badge
alter table menu_items add column if not exists mrp numeric(12,2);
