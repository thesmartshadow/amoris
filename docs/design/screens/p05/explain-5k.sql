BEGIN;
INSERT INTO brands (name, slug, is_house, is_active, sort, created_at, updated_at)
SELECT jsonb_build_object('ar','دار '||g,'en','House '||g), 'scale-house-'||g, false, true, g, now(), now() FROM generate_series(1,20) g;
INSERT INTO products (brand_id, name, slug, gender, concentration, is_active, published_at, search_text, search_names, is_featured, created_at, updated_at)
SELECT (SELECT id FROM brands WHERE slug='scale-house-'||(1+g%20)),
       jsonb_build_object('ar','عطر تجريبي '||g,'en','Scale perfume '||g), 'scale-'||g,
       (ARRAY['men','women','unisex'])[1+g%3], 'edp', true, now() - (g||' minutes')::interval,
       'house '||(1+g%20)||' دار '||(1+g%20)||' scale perfume '||g||' عطر تجريبي '||g||' '||(ARRAY['oud','musk','rose','amber','vanilla'])[1+g%5]||' عنبر ورد مسك 100ml 100 مل',
       'house '||(1+g%20)||' | scale perfume '||g, g%17=0, now(), now()
FROM generate_series(1,5000) g;
INSERT INTO product_variants (product_id, size_ml, sku, price, stock, is_active, sort, created_at, updated_at)
SELECT p.id, s.ml, 'SC-'||p.id||'-'||s.ml, (20+(p.id%200))*1000 + s.ml*100, CASE WHEN p.id%7=0 THEN 0 ELSE 5 END, true, 0, now(), now()
FROM products p CROSS JOIN (VALUES (50),(100)) s(ml) WHERE p.slug LIKE 'scale-%';
ANALYZE products; ANALYZE product_variants; ANALYZE brands;
\echo '=== listing: gender men, featured, page 1'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) select * from "products" where "products"."is_active" = true and "products"."published_at" is not null and "products"."price_from" is not null and exists (select * from "brands" where "products"."brand_id" = "brands"."id" and "is_active" = true) and "products"."gender" = 'men' order by "products"."in_stock" desc, (select brands.is_house from brands where brands.id = products.brand_id) desc, "products"."is_featured" desc, "products"."published_at" desc, "products"."id" desc limit 24;
\echo '=== listing: all, newest, page 3'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) select * from "products" where "products"."is_active" = true and "products"."published_at" is not null and "products"."price_from" is not null and exists (select * from "brands" where "products"."brand_id" = "brands"."id" and "is_active" = true) order by "products"."in_stock" desc, "products"."published_at" desc, "products"."id" desc limit 24 offset 48;
\echo '=== listing: all, price asc + size filter'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) select * from "products" where "products"."is_active" = true and "products"."published_at" is not null and "products"."price_from" is not null and exists (select * from "brands" where "products"."brand_id" = "brands"."id" and "is_active" = true) and exists (select 1 from product_variants where product_variants.product_id = products.id and is_active and size_ml in (100)) and products.price_from between 50000 and 120000 order by "products"."in_stock" desc, products.price_from, "products"."id" desc limit 24;
\echo '=== search: عود (3 chars) relevance'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) select * from "products" where "products"."is_active" = true and "products"."published_at" is not null and "products"."price_from" is not null and exists (select * from "brands" where "products"."brand_id" = "brands"."id" and "is_active" = true) and (products.search_text LIKE '%perfume 4242%' or 'perfume 4242' <% products.search_text) order by "products"."in_stock" desc, CASE WHEN (' | ' || products.search_names || ' | ') LIKE '% | perfume 4242 | %' THEN 0 WHEN (' | ' || products.search_names) LIKE '% | perfume 4242%' THEN 1 WHEN (' ' || products.search_names) LIKE '% perfume 4242%' THEN 2 ELSE 3 END, word_similarity('perfume 4242', products.search_text) DESC, "products"."id" desc limit 24;
\echo '=== search: vanila (typo)'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) select id from "products" where "products"."is_active" = true and (products.search_text LIKE '%vanila%' or 'vanila' <% products.search_text) limit 24;
ROLLBACK;
