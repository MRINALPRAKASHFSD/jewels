CREATE OR REPLACE FUNCTION public.reorder_lookbook_items(_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  requested_count integer := COALESCE(cardinality(_ids), 0);
  visible_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Staff access required' USING ERRCODE = '42501';
  END IF;

  IF requested_count = 0 THEN
    RETURN;
  END IF;

  IF (SELECT count(DISTINCT id) FROM unnest(_ids) AS requested(id)) <> requested_count THEN
    RAISE EXCEPTION 'Lookbook order contains duplicate item ids' USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO visible_count
  FROM public.lookbook_items
  WHERE id = ANY(_ids);

  IF visible_count <> requested_count THEN
    RAISE EXCEPTION 'Lookbook items changed. Reload and try again.' USING ERRCODE = '40001';
  END IF;

  UPDATE public.lookbook_items AS item
  SET sort_order = requested.position - 1
  FROM unnest(_ids) WITH ORDINALITY AS requested(id, position)
  WHERE item.id = requested.id;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_lookbook_items(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_lookbook_items(uuid[]) TO authenticated;
