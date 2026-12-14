-- Incremental migration: delivery distance columns, receipt URL, GCash/Cash constraint, and receipts storage bucket

alter table public.orders
  add column if not exists delivery_zone text not null default 'pickup',
  add column if not exists distance_km numeric,
  add column if not exists payment_receipt_url text not null default '';

alter table public.order_boxes
  add column if not exists box_label text not null default 'BOX-1',
  add column if not exists sort_order integer not null default 0;

-- Normalize any legacy payment methods before enforcing GCash/Cash constraint
update public.orders
set payment_method = 'gcash'
where payment_method not in ('gcash', 'cash');

update public.payment_events
set payment_method = 'gcash'
where payment_method not in ('gcash', 'cash');

alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check check (payment_method in ('gcash', 'cash'));

alter table public.payment_events drop constraint if exists payment_events_payment_method_check;
alter table public.payment_events
  add constraint payment_events_payment_method_check check (payment_method in ('gcash', 'cash'));

-- Public Storage bucket for uploaded GCash payment receipts
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read receipts" on storage.objects;
create policy "Public read receipts"
  on storage.objects for select
  to public
  using (bucket_id = 'receipts');

-- Refresh PostgREST schema cache
notify pgrst, 'reload schema';
