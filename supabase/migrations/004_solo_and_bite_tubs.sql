-- Migration 004: Enable Solo Cookies (size = 1) and Snackable Bite Tubs in order_boxes

alter table public.order_boxes
  drop constraint if exists order_boxes_size_check;

alter table public.order_boxes
  add constraint order_boxes_size_check
  check (size in (1, 4, 6));

alter table public.order_boxes
  drop constraint if exists order_boxes_bundle_name_check;

alter table public.order_boxes
  add constraint order_boxes_bundle_name_check
  check (
    bundle_name in (
      'Solo Cookie',
      'Classic Assorted',
      'Premium Assorted',
      'Soft Bakes Bundle',
      'Snackable Bite Tub'
    )
  );

notify pgrst, 'reload schema';
