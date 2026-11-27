ALTER TABLE public.tradeline_purchase_deadlines
  ADD COLUMN admin_approved boolean NOT NULL DEFAULT false,
  ADD COLUMN approved_at timestamptz,
  ADD COLUMN approved_by uuid;
UPDATE public.tradeline_purchase_deadlines SET admin_approved = true, approved_at = now();

CREATE OR REPLACE FUNCTION public.set_tradeline_approval(p_listing_ids text[], p_approved boolean)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501'; END IF;
  UPDATE public.tradeline_purchase_deadlines
     SET admin_approved = p_approved,
         approved_at = CASE WHEN p_approved THEN now() ELSE NULL END,
         approved_by = auth.uid()
   WHERE listing_id = ANY(p_listing_ids) AND admin_approved IS DISTINCT FROM p_approved;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_tradeline_approval(text[], boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_tradeline_approval(text[], boolean) TO authenticated, service_role;