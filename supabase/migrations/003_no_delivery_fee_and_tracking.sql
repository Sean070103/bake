-- Migration 003: Zero out delivery fee, ensure customer location & receipt columns exist,
-- and optimize order tracking lookups.

alter table public.orders
  add column if not exists delivery_address text not null default '',
  add column if not exists payment_receipt_url text not null default '',
  add column if not exists delivery_fee integer not null default 0;

alter table public.order_boxes
  add column if not exists box_label text not null default 'BOX-1',
  add column if not exists sort_order integer not null default 0;

-- Helpful indexes for customer order tracking (case-insensitive order ID + contact)
create index if not exists idx_orders_id_lower on public.orders (lower(id));
create index if not exists idx_orders_contact on public.orders (contact);

-- Ensure public receipts storage bucket exists
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read receipts" on storage.objects;
create policy "Public read receipts"
  on storage.objects for select
  to public
  using (bucket_id = 'receipts');

-- Reload PostgREST schema cache so new/updated columns are immediately visible
notify pgrst, 'reload schema';
