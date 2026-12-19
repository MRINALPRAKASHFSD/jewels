-- Public homepage content is already separated from staff-only homepage_drafts.
-- Let the public read published section rows (including is_active) so the
-- storefront can honor Admin's hide/show switch instead of treating hidden
-- rows as missing and restoring the active local default.
DROP POLICY IF EXISTS "Visible homepage sections" ON public.homepage_sections;
CREATE POLICY "Visible homepage sections" ON public.homepage_sections
  FOR SELECT TO anon, authenticated
  USING (true);
