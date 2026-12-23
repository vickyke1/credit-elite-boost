-- No generated listings are migrated. Only a trusted, permissioned supplier
-- verification process may populate or refresh this catalog.
CREATE TABLE public.verified_tradeline_inventory (
  listing_id text PRIMARY KEY REFERENCES public.tradeline_purchase_deadlines(listing_id),
  source_reference text NOT NULL UNIQUE CHECK (length(btrim(source_reference)) > 0),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  bank_name text NOT NULL CHECK (length(btrim(bank_name)) > 0),
  card_name text NOT NULL CHECK (length(btrim(card_name)) > 0),
  card_id text NOT NULL UNIQUE CHECK (length(btrim(card_id)) > 0 AND length(card_id) <= 32),
  credit_limit integer NOT NULL CHECK (credit_limit > 0),
  date_opened date NOT NULL,
  price numeric(12,2) NOT NULL CHECK (price > 0),
  availability integer NOT NULL CHECK (availability >= 0),
  supplier_deadline date NOT NULL,
  reporting_start date NOT NULL,
  reporting_end date NOT NULL,
  verified_at timestamptz NOT NULL,
  verified_until date NOT NULL,
  CHECK (verified_at <= now()),
  CHECK (date_opened <= (verified_at AT TIME ZONE 'UTC')::date),
  CHECK (verified_until >= (verified_at AT TIME ZONE 'UTC')::date),
  CHECK (supplier_deadline >= (verified_at AT TIME ZONE 'UTC')::date),
  CHECK (reporting_start >= supplier_deadline AND reporting_end >= reporting_start)
);
ALTER TABLE public.verified_tradeline_inventory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.verified_tradeline_inventory FROM PUBLIC, anon, authenticated;
-- The source reference is an internal opaque supplier/evidence key, not public.
GRANT SELECT (listing_id, slug, bank_name, card_name, card_id, credit_limit,
  date_opened, price, availability, supplier_deadline, reporting_start, reporting_end,
  verified_at, verified_until) ON public.verified_tradeline_inventory TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.verified_tradeline_inventory TO service_role;

CREATE POLICY "Public current verified stock" ON public.verified_tradeline_inventory
FOR SELECT TO anon, authenticated USING (
  availability > 0 AND verified_at <= now()
  AND verified_until >= (now() AT TIME ZONE 'UTC')::date
  AND supplier_deadline >= (now() AT TIME ZONE 'UTC')::date
  AND EXISTS (
    SELECT 1 FROM public.tradeline_purchase_deadlines d
    WHERE d.listing_id = verified_tradeline_inventory.listing_id
      AND d.admin_approved
      AND d.purchase_deadline >= (now() AT TIME ZONE 'UTC')::date
  )
);
CREATE POLICY "Admins read historical verified stock" ON public.verified_tradeline_inventory
FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Invoker permissions preserve RLS on the base tables. An old admin deadline
-- extension can never exceed the independently confirmed supplier cutoff.
CREATE VIEW public.verified_tradeline_catalog WITH (security_invoker = true) AS
SELECT v.listing_id, v.slug, v.bank_name, v.card_name, v.card_id,
  v.credit_limit, v.date_opened, v.price, v.availability,
  least(v.supplier_deadline, d.purchase_deadline) AS purchase_deadline,
  v.supplier_deadline, v.reporting_start, v.reporting_end,
  v.verified_at, v.verified_until, d.admin_approved
FROM public.verified_tradeline_inventory v
JOIN public.tradeline_purchase_deadlines d ON d.listing_id = v.listing_id;
REVOKE ALL ON public.verified_tradeline_catalog FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.verified_tradeline_catalog TO anon, authenticated, service_role;
