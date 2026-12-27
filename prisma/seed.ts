import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const categories = [
  { name: "Almonds", slug: "almonds", image: "/products/almonds.jpg" },
  { name: "Figs", slug: "figs", image: "/products/figs.jpg" },
  { name: "Pine nuts", slug: "pine-nuts", image: "/products/pine-nuts.jpg" },
  { name: "Seeds", slug: "seeds", image: "/products/melon-seeds.jpg" },
  { name: "Raisins", slug: "raisins", image: "/products/green-raisins.jpg" },
  { name: "Walnuts", slug: "walnuts", image: "/products/walnuts.jpg" },
  { name: "Pistachios", slug: "pistachios", image: "/products/pistachios.jpg" },
  { name: "Dates & specialties", slug: "dates-specialties", image: "/products/dates.jpg" },
];

const products = [
  { name: "Logari Shahi Mamra", slug: "logari-shahi-mamra", category: "almonds", image: "/products/almonds.jpg", wholesalePerKg: 3650, retailPerKg: 5800 },
  { name: "Balkhabi Mamra", slug: "balkhabi-mamra", category: "almonds", image: "/products/almonds.jpg", wholesalePerKg: 3150, retailPerKg: 5200 },
  { name: "Shakh e Buz", slug: "shakh-e-buz", category: "dates-specialties", image: "/products/cashews.jpg", wholesalePerKg: 3450, retailPerKg: 5400 },
  { name: "Anjeer G2", slug: "anjeer-g2", category: "figs", image: "/products/figs.jpg", wholesalePerKg: 1150, retailPerKg: 2000 },
  { name: "Anjeer G1", slug: "anjeer-g1", category: "figs", image: "/products/figs.jpg", wholesalePerKg: 1480, retailPerKg: 2300 },
  { name: "Pine Nuts", slug: "pine-nuts", category: "pine-nuts", image: "/products/pine-nuts.jpg", wholesalePerKg: 4180, retailPerKg: 6500 },
  { name: "Kharbuza", slug: "kharbuza", category: "seeds", image: "/products/melon-seeds.jpg", wholesalePerKg: 1080, retailPerKg: 1400 },
  { name: "Black Raisins G1", slug: "black-raisins-g1", category: "raisins", image: "/products/black-raisins.jpg", wholesalePerKg: 1090, retailPerKg: 1400 },
  { name: "Green Raisins G1", slug: "green-raisins-g1", category: "raisins", image: "/products/green-raisins.jpg", wholesalePerKg: 980, retailPerKg: 1280 },
  { name: "Walnuts", slug: "walnuts", category: "walnuts", image: "/products/walnuts.jpg", wholesalePerKg: 1620, retailPerKg: 2400 },
  { name: "Pista AFG", slug: "pista-afg", category: "pistachios", image: "/products/pistachios.jpg", wholesalePerKg: 3150, retailPerKg: 3500 },
  { name: "Logari Mamra — ₹2,500/kg", slug: "logari-mamra-2500-retail-kg", category: "almonds", image: "/products/almonds.jpg", wholesalePerKg: 2030, retailPerKg: 2500 },
  { name: "Logari Mamra — ₹2,700/kg", slug: "logari-mamra-2700-retail-kg", category: "almonds", image: "/products/almonds.jpg", wholesalePerKg: 2350, retailPerKg: 2700 },
  { name: "Mamra", slug: "mamra", category: "almonds", image: "/products/almonds.jpg", wholesalePerKg: 2450, retailPerKg: 2900 },
  { name: "Sattar bai", slug: "sattar-bai", category: "dates-specialties", image: "/products/dates.jpg", wholesalePerKg: 3250, retailPerKg: 5300 },
  { name: "Logari G1", slug: "logari-g1", category: "almonds", image: "/products/almonds.jpg", wholesalePerKg: 3150, retailPerKg: 4900 },
];

const packGrams = [100, 250, 500, 1000, 2000, 5000] as const;
const moneyForPack = (perKg: number, grams: number) => (perKg * grams / 1000).toFixed(2);

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Development catalogue data cannot be loaded in production.");
  for (const category of categories) await db.category.upsert({ where: { slug: category.slug }, update: { name: category.name, image: category.image }, create: category });

  // Retire the original illustrative seed products when this catalogue is applied.
  await db.product.updateMany({ where: { slug: { in: ["california-almonds", "whole-cashews", "green-pistachios", "medjool-dates"] } }, data: { active: false } });

  for (const item of products) {
    const category = await db.category.findUniqueOrThrow({ where: { slug: item.category } });
    const product = await db.product.upsert({
      where: { slug: item.slug },
      update: { name: item.name, categoryId: category.id, image: item.image, active: true, featured: true, description: `${item.name}. Carefully selected and packed to preserve its natural flavour and freshness.` },
      create: { name: item.name, slug: item.slug, categoryId: category.id, image: item.image, active: true, featured: true, description: `${item.name}. Carefully selected and packed to preserve its natural flavour and freshness.` },
    });
    for (const grams of packGrams) {
      const label = grams >= 1000 ? `${grams / 1000}kg` : `${grams}g`;
      await db.variant.upsert({
        where: { productId_grams: { productId: product.id, grams } },
        update: { label, price: moneyForPack(item.retailPerKg, grams), wholesalePrice: moneyForPack(item.wholesalePerKg, grams), active: true },
        create: { productId: product.id, label, grams, price: moneyForPack(item.retailPerKg, grams), wholesalePrice: moneyForPack(item.wholesalePerKg, grams), stock: 10 },
      });
    }
  }
  console.log(`Loaded ${products.length} products with ${packGrams.length} pack sizes each.`);
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => db.$disconnect());
