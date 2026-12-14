-- Soft Bakes by Siestine: Orders, Boxes, and Payment Tracking Schema

create extension if not exists pgcrypto;

-- Sequential order number starting at SB-1001
create sequence if not exists public.order_id_seq start with 1001 increment by 1;

create or replace function public.next_order_id()
returns text
language sql
as $$
  select 'SB-' || nextval('public.order_id_seq')::text;
$$;

-- Main orders table
create table if not exists public.orders (
  id text primary key default public.next_order_id(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  customer_name text not null,
  contact text not null,
  email text not null default '',
  fulfillment_type text not null check (fulfillment_type in ('pickup', 'delivery')),
  delivery_zone text not null default 'pickup',
  distance_km numeric,
  delivery_address text not null default '',
  delivery_date text not null default '',
  notes text not null default '',
  subtotal integer not null check (subtotal >= 0),
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  total_amount integer not null check (total_amount >= 0),
  payment_method text not null check (payment_method in ('gcash', 'cash')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'pending_verification', 'paid', 'refunded')),
  amount_paid integer not null default 0 check (amount_paid >= 0),
  payment_reference text not null default '',
  payment_receipt_url text not null default '',
  paid_at timestamptz,
  order_status text not null default 'new' check (order_status in ('new', 'confirmed', 'baking', 'ready', 'completed', 'cancelled'))
);

-- Individual cookie boxes belonging to an order
create table if not exists public.order_boxes (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  box_label text not null,
  size integer not null check (size in (4, 6)),
  bundle_name text not null check (bundle_name in ('Classic Assorted', 'Premium Assorted', 'Soft Bakes Bundle')),
  bundle_price integer not null check (bundle_price >= 0),
  menu_total integer not null check (menu_total >= 0),
  cookies jsonb not null,
  sort_order integer not null default 0
);

-- Audit log for every payment update / verification
create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  created_at timestamptz not null default now(),
  previous_status text,
  new_status text not null check (new_status in ('unpaid', 'pending_verification', 'paid', 'refunded')),
  amount integer not null default 0,
  payment_method text not null check (payment_method in ('gcash', 'cash')),
  reference text not null default '',
  note text not null default ''
);

-- Auto-update updated_at on orders
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row
  execute function public.set_updated_at();

-- Indexes for fast admin filtering and sorting
create index if not exists idx_orders_created_at on public.orders (created_at desc);
create index if not exists idx_orders_order_status on public.orders (order_status);
create index if not exists idx_orders_payment_status on public.orders (payment_status);
create index if not exists idx_order_boxes_order_id on public.order_boxes (order_id);
create index if not exists idx_payment_events_order_id on public.payment_events (order_id, created_at desc);

-- Row Level Security (strict by default; Next.js server uses SUPABASE_SERVICE_ROLE_KEY)
alter table public.orders enable row level security;
alter table public.order_boxes enable row level security;
alter table public.payment_events enable row level security;

-- Authenticated admin policies (optional if using Supabase Auth directly from client)
create policy "Authenticated users can read orders"
  on public.orders for select
  to authenticated
  using (true);

create policy "Authenticated users can update orders"
  on public.orders for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete orders"
  on public.orders for delete
  to authenticated
  using (true);

create policy "Authenticated users can read order boxes"
  on public.order_boxes for select
  to authenticated
  using (true);

create policy "Authenticated users can read payment events"
  on public.payment_events for select
  to authenticated
  using (true);
