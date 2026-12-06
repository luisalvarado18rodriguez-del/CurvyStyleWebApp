ALTER TABLE "inventory_categories" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "inventory_origins" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
-- Duplicates that differ only in case or spaces are folded into the oldest
-- entry; the extra rows are archived and renamed so the unique index fits.
UPDATE "inventory_products" AS p SET "origin_id" = keep.id FROM "inventory_origins" AS dup, LATERAL (SELECT min(o.id) AS id FROM "inventory_origins" AS o WHERE lower(trim(o.name)) = lower(trim(dup.name))) AS keep WHERE p.origin_id = dup.id AND dup.id <> keep.id;--> statement-breakpoint
UPDATE "inventory_origins" AS dup SET "active" = false, "name" = trim(dup.name) || ' #' || dup.id WHERE EXISTS (SELECT 1 FROM "inventory_origins" AS o WHERE lower(trim(o.name)) = lower(trim(dup.name)) AND o.id < dup.id);--> statement-breakpoint
UPDATE "inventory_products" AS p SET "category_id" = keep.id FROM "inventory_categories" AS dup, LATERAL (SELECT min(c.id) AS id FROM "inventory_categories" AS c WHERE lower(trim(c.name)) = lower(trim(dup.name))) AS keep WHERE p.category_id = dup.id AND dup.id <> keep.id;--> statement-breakpoint
UPDATE "inventory_categories" AS dup SET "active" = false, "name" = trim(dup.name) || ' #' || dup.id WHERE EXISTS (SELECT 1 FROM "inventory_categories" AS c WHERE lower(trim(c.name)) = lower(trim(dup.name)) AND c.id < dup.id);--> statement-breakpoint
-- Categories that only existed as free text on products become real rows.
INSERT INTO "inventory_categories" ("name") SELECT DISTINCT ON (lower(trim(p.category))) trim(p.category) FROM "inventory_products" AS p WHERE p.category IS NOT NULL AND trim(p.category) <> '' AND NOT EXISTS (SELECT 1 FROM "inventory_categories" AS c WHERE lower(c.name) = lower(trim(p.category))) ORDER BY lower(trim(p.category)), p.id;--> statement-breakpoint
UPDATE "inventory_products" AS p SET "category_id" = c.id FROM "inventory_categories" AS c WHERE p.category_id IS NULL AND p.category IS NOT NULL AND lower(c.name) = lower(trim(p.category));--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_categories_name_unique" ON "inventory_categories" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_origins_name_unique" ON "inventory_origins" USING btree (lower("name"));
