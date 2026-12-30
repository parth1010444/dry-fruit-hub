ALTER TABLE "Product" ALTER COLUMN "categoryId" DROP NOT NULL;

ALTER TABLE "Product" DROP CONSTRAINT "Product_categoryId_fkey";
ALTER TABLE "Product"
  ADD CONSTRAINT "Product_categoryId_fkey"
  FOREIGN KEY ("categoryId") REFERENCES "Category"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "Category" ("id", "name", "slug", "image", "createdAt") VALUES
  ('category_almonds', 'Almonds', 'almonds', '/products/almonds.jpg', CURRENT_TIMESTAMP),
  ('category_figs', 'Figs', 'figs', '/products/figs.jpg', CURRENT_TIMESTAMP),
  ('category_pine_nuts', 'Pine nuts', 'pine-nuts', '/products/pine-nuts.jpg', CURRENT_TIMESTAMP),
  ('category_seeds', 'Seeds', 'seeds', '/products/melon-seeds.jpg', CURRENT_TIMESTAMP),
  ('category_raisins', 'Raisins', 'raisins', '/products/green-raisins.jpg', CURRENT_TIMESTAMP),
  ('category_walnuts', 'Walnuts', 'walnuts', '/products/walnuts.jpg', CURRENT_TIMESTAMP),
  ('category_pistachios', 'Pistachios', 'pistachios', '/products/pistachios.jpg', CURRENT_TIMESTAMP),
  ('category_dates_specialties', 'Dates & specialties', 'dates-specialties', '/products/dates.jpg', CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;
