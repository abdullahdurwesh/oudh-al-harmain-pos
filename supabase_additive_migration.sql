-- OUDH AL HARMAIN POS: receipt/customer contact migration
-- Safe additive changes only. Existing sales and data are preserved.

ALTER TABLE public.pos_sales
  ADD COLUMN IF NOT EXISTS cashier_name text,
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS customer_phone text;

CREATE INDEX IF NOT EXISTS idx_pos_sales_sale_number
  ON public.pos_sales (sale_number);

CREATE INDEX IF NOT EXISTS idx_pos_sales_customer_phone
  ON public.pos_sales (customer_phone);

-- The phone number is stored on the sale record for customer purchase-history lookup.
-- It is intentionally never rendered on the printed receipt.
-- Existing RLS policies continue to apply; do not disable RLS or use service_role in browser code.
