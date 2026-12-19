-- Keep the unchanged sample catalogue seeded by the original setup migration
-- out of the public storefront until the client approves and replaces it.
-- Match the original seed's names, prices, materials, certification text, and
-- creation dates so this does not unpublish records that Admin has materially
-- edited. Records remain intact and can be reviewed/published by staff. The
-- collections and lookbook tables use a status column; their old is_active
-- columns were removed by the CMS migration.

UPDATE public.products AS product
SET status = 'draft'
FROM (VALUES
  ('celestial-diamond-ring', 'Celestial Ring', 84500::numeric, '18K Gold', 'Diamond', 'IGI certified · BIS Hallmarked', DATE '2026-03-02'),
  ('heritage-pearl-jhumka', 'Heritage Jhumka', 126000::numeric, '22K Gold', 'Pearl', 'BIS Hallmarked', DATE '2026-02-11'),
  ('solitaire-diamond-pendant', 'Solitaire Pendant', 98000::numeric, '18K Gold', 'Diamond', 'IGI certified · BIS Hallmarked', DATE '2026-01-20'),
  ('aurum-engraved-bangles', 'Aurum Bangles', NULL::numeric, '22K Gold', 'Other', 'BIS Hallmarked', DATE '2025-12-04'),
  ('verdant-emerald-ring', 'Verdant Ring', 168000::numeric, '18K Gold', 'Emerald', 'IGI certified · BIS Hallmarked', DATE '2026-09-12'),
  ('rani-ruby-studs', 'Rani Studs', 42000::numeric, '18K Gold', 'Ruby', 'IGI certified · BIS Hallmarked', DATE '2026-09-01'),
  ('moonlight-pearl-strand', 'Moonlight Strand', 74000::numeric, '18K Gold', 'Pearl', 'BIS Hallmarked', DATE '2026-04-18'),
  ('lumiere-tennis-bracelet', 'Lumière Bracelet', 245000::numeric, 'White Gold', 'Diamond', 'IGI certified · BIS Hallmarked', DATE '2026-08-22'),
  ('monarch-onyx-signet', 'Monarch Signet', 92000::numeric, '18K Gold', 'Other', 'BIS Hallmarked', DATE '2026-05-09'),
  ('maharani-bridal-choker', 'Maharani Choker', NULL::numeric, '22K Gold', 'Emerald', 'IGI certified · BIS Hallmarked', DATE '2026-06-30'),
  ('nila-sapphire-pendant', 'Nila Pendant', 136000::numeric, 'Platinum', 'Sapphire', 'IGI certified · BIS Hallmarked', DATE '2026-09-20'),
  ('dune-rose-gold-hoops', 'Dune Hoops', 58000::numeric, 'Rose Gold', 'Other', 'BIS Hallmarked', DATE '2026-09-25'),
  ('panna-emerald-drop-necklace', 'Panna Necklace', 112000::numeric, '22K Gold', 'Emerald', 'IGI certified · BIS Hallmarked', DATE '2026-03-28'),
  ('solace-diamond-band', 'Solace Band', 22500::numeric, '18K Gold', 'Diamond', 'IGI certified · BIS Hallmarked', DATE '2026-02-02'),
  ('vivaah-bridal-chandbali', 'Vivaah Chandbali', 285000::numeric, '22K Gold', 'Pearl', 'BIS Hallmarked', DATE '2026-07-14'),
  ('keystone-gold-cuff', 'Keystone Cuff', 48000::numeric, '18K Gold', 'Other', 'BIS Hallmarked', DATE '2026-05-30')
) AS demo(slug, name, price, metal, stone, certification, seed_date)
WHERE product.slug = demo.slug
  AND product.name = demo.name
  AND product.price IS NOT DISTINCT FROM demo.price
  AND product.metal IS NOT DISTINCT FROM demo.metal
  AND product.stone IS NOT DISTINCT FROM demo.stone
  AND product.certification IS NOT DISTINCT FROM demo.certification
  AND product.created_at::date = demo.seed_date
  AND product.status = 'published';

-- These collection names/descriptions and Lookbook I-III object paths are
-- unchanged editorial demo seeds from the same setup migration.
UPDATE public.collections AS collection
SET status = 'draft'
FROM (VALUES
  ('celestial', 'Celestial', 'Light, held in gold.', 'Fluid silhouettes and diamonds that catch the light.'),
  ('heritage', 'Heritage', 'Where tradition meets modern form.', 'Temple motifs, polki and pearls, reconsidered.'),
  ('aurum', 'Aurum', 'The quiet statement.', 'Sculptural gold, coloured stones, few words.')
) AS demo(slug, name, tagline, description)
WHERE collection.slug = demo.slug
  AND collection.name = demo.name
  AND collection.tagline = demo.tagline
  AND collection.description = demo.description
  AND collection.status = 'published';

UPDATE public.lookbook_items AS lookbook
SET status = 'draft'
WHERE (lookbook.title, lookbook.storage_path) IN (
  ('Lookbook I', 'look-1/image.jpg'),
  ('Lookbook II', 'look-2/image.jpg'),
  ('Lookbook III', 'look-3/image.jpg')
)
  AND lookbook.status = 'published';
