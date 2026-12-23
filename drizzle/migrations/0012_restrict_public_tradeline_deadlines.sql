DROP POLICY IF EXISTS "Public listing deadlines" ON public.tradeline_purchase_deadlines;
CREATE POLICY "Public active listing deadlines" ON public.tradeline_purchase_deadlines
  FOR SELECT TO anon
  USING (
    admin_approved = true
    AND purchase_deadline >= (now() AT TIME ZONE 'UTC')::date
  );
CREATE POLICY "Authenticated active listings and admin history" ON public.tradeline_purchase_deadlines
  FOR SELECT TO authenticated
  USING (
    (
      admin_approved = true
      AND purchase_deadline >= (now() AT TIME ZONE 'UTC')::date
    )
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );