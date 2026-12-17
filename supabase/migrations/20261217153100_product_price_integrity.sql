-- Numeric(12,2) already caps precision. This adds the missing rule that a
-- product is either explicitly price-on-request with no stored amount, or has
-- a positive catalogue price. NOT VALID lets existing rows be reviewed first;
-- PostgreSQL still enforces the constraint for new and updated rows.
ALTER TABLE public.products
  ADD CONSTRAINT products_price_integrity
  CHECK (
    (price_on_request AND price IS NULL)
    OR (NOT price_on_request AND price IS NOT NULL AND price > 0)
  ) NOT VALID;
