-- Optional seed data for Soft Bakes by Siestine
insert into public.orders (
  id, created_at, updated_at, customer_name, contact, email,
  fulfillment_type, delivery_address, delivery_date, notes,
  subtotal, delivery_fee, total_amount,
  payment_method, payment_status, amount_paid, payment_reference, paid_at, order_status
) values
(
  'SB-1001', now() - interval '52 hours', now() - interval '50 hours',
  'Camille Reyes', '+63 917 482 1904', 'camille.reyes@example.com',
  'delivery', 'Unit 14B, Salcedo Park Tower, Makati', '2026-12-14',
  'Please include gift note: Happy Birthday Ate!',
  319, 80, 399,
  'gcash', 'paid', 399, 'GC-884920114', now() - interval '50 hours', 'completed'
),
(
  'SB-1002', now() - interval '26 hours', now() - interval '24 hours',
  'Marco Villanueva', '@marco.v', '',
  'pickup', '', '2026-12-15',
  'Afternoon batch around 3 PM',
  438, 0, 438,
  'gcash', 'paid', 438, 'GC-551920834', now() - interval '24 hours', 'ready'
),
(
  'SB-1003', now() - interval '14 hours', now() - interval '14 hours',
  'Bea Alonzo-Cruz', '+63 998 311 7742', '',
  'delivery', '42 Katipunan Ave, Loyola Heights, QC', '2026-12-15',
  'Leave with lobby guard if unavailable.',
  289, 110, 399,
  'gcash', 'pending_verification', 0, 'GC-903418275', null, 'baking'
)
on conflict (id) do nothing;

insert into public.order_boxes (order_id, box_label, size, bundle_name, bundle_price, menu_total, cookies, sort_order)
select 'SB-1001', 'BOX-1', 6, 'Soft Bakes Bundle', 319, 390,
  '[{"name":"The Classic Crumble","category":"classic","unitPrice":60,"quantity":1},{"name":"Brown Butter Noir","category":"classic","unitPrice":60,"quantity":1},{"name":"Midnight Double","category":"classic","unitPrice":60,"quantity":1},{"name":"Crimson Kiss","category":"premium","unitPrice":70,"quantity":1},{"name":"Campfire Dream","category":"premium","unitPrice":70,"quantity":1},{"name":"Matcha-Berry Bliss","category":"premium","unitPrice":70,"quantity":1}]'::jsonb,
  0
where not exists (select 1 from public.order_boxes where order_id = 'SB-1001');

insert into public.order_boxes (order_id, box_label, size, bundle_name, bundle_price, menu_total, cookies, sort_order)
select 'SB-1002', 'BOX-1', 4, 'Premium Assorted', 239, 280,
  '[{"name":"Crimson Kiss","category":"premium","unitPrice":70,"quantity":2},{"name":"Campfire Dream","category":"premium","unitPrice":70,"quantity":1},{"name":"Matcha-Berry Bliss","category":"premium","unitPrice":70,"quantity":1}]'::jsonb,
  0
where not exists (select 1 from public.order_boxes where order_id = 'SB-1002' and box_label = 'BOX-1');

insert into public.order_boxes (order_id, box_label, size, bundle_name, bundle_price, menu_total, cookies, sort_order)
select 'SB-1002', 'BOX-2', 4, 'Classic Assorted', 199, 240,
  '[{"name":"The Classic Crumble","category":"classic","unitPrice":60,"quantity":2},{"name":"Brown Butter Noir","category":"classic","unitPrice":60,"quantity":1},{"name":"Midnight Double","category":"classic","unitPrice":60,"quantity":1}]'::jsonb,
  1
where not exists (select 1 from public.order_boxes where order_id = 'SB-1002' and box_label = 'BOX-2');

insert into public.order_boxes (order_id, box_label, size, bundle_name, bundle_price, menu_total, cookies, sort_order)
select 'SB-1003', 'BOX-1', 6, 'Classic Assorted', 289, 360,
  '[{"name":"The Classic Crumble","category":"classic","unitPrice":60,"quantity":2},{"name":"Brown Butter Noir","category":"classic","unitPrice":60,"quantity":2},{"name":"Midnight Double","category":"classic","unitPrice":60,"quantity":2}]'::jsonb,
  0
where not exists (select 1 from public.order_boxes where order_id = 'SB-1003');

-- Advance sequence past seeded rows
select setval('public.order_id_seq', greatest(1003, (select coalesce(max(substring(id from 4)::int), 1000) from public.orders)));
