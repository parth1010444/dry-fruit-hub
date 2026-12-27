import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const categories = [
  { name: "Almonds", slug: "almonds", image: "https://images.unsplash.com/photo-1508061253366-f7da158b6d46?auto=format&fit=crop&w=900&q=80" },
  { name: "Cashews", slug: "cashews", image: "https://images.unsplash.com/photo-1563292769-4e05b34d9b4e?auto=format&fit=crop&w=900&q=80" },
  { name: "Pistachios", slug: "pistachios", image: "https://images.unsplash.com/photo-1524593166156-312f362e7f49?auto=format&fit=crop&w=900&q=80" },
  { name: "Dates", slug: "dates", image: "https://images.unsplash.com/photo-1590822140264-65a7c1e60b07?auto=format&fit=crop&w=900&q=80" },
  { name: "Mixed fruits", slug: "mixed-fruits", image: "https://images.unsplash.com/photo-1608797178974-15b35a64ede9?auto=format&fit=crop&w=900&q=80" },
  { name: "Seeds", slug: "seeds", image: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=900&q=80" },
];
const sampleProducts = [
  { name: "California Almonds", slug: "california-almonds", category: "almonds", description: "Crisp, buttery almonds with a delicate sweetness. A nourishing handful for slow mornings and afternoon pauses.", origin: "California", image: "https://images.unsplash.com/photo-1508061253366-f7da158b6d46?auto=format&fit=crop&w=1200&q=85", prices: [[100, 120], [250, 285], [500, 550], [1000, 1040]] },
  { name: "Whole Cashews", slug: "whole-cashews", category: "cashews", description: "Whole, creamy cashews selected for their rich flavour and satisfying crunch. Lovely on their own or in your favourite recipes.", origin: "Goa", image: "https://images.unsplash.com/photo-1563292769-4e05b34d9b4e?auto=format&fit=crop&w=1200&q=85", prices: [[100, 145], [250, 345], [500, 660], [1000, 1280]] },
  { name: "Green Pistachios", slug: "green-pistachios", category: "pistachios", description: "Naturally vibrant pistachios with a mellow, earthy flavour. A little something special for sharing around the table.", origin: "Iran", image: "https://images.unsplash.com/photo-1524593166156-312f362e7f49?auto=format&fit=crop&w=1200&q=85", prices: [[100, 185], [250, 440], [500, 850], [1000, 1650]] },
  { name: "Medjool Dates", slug: "medjool-dates", category: "dates", description: "Soft, generously sized dates with deep caramel notes. Naturally sweet, wonderfully tender, and ready for a quiet treat.", origin: "Jordan Valley", image: "https://images.unsplash.com/photo-1590822140264-65a7c1e60b07?auto=format&fit=crop&w=1200&q=85", prices: [[100, 110], [250, 255], [500, 480], [1000, 900]] },
];

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Development seed data cannot be loaded in production.");
  for (const category of categories) await db.category.upsert({ where: { slug: category.slug }, update: { name: category.name, image: category.image }, create: category });
  for (const [index, item] of sampleProducts.entries()) {
    const category = await db.category.findUniqueOrThrow({ where: { slug: item.category } });
    await db.product.upsert({ where: { slug: item.slug }, update: {}, create: { name: item.name, slug: item.slug, description: item.description, origin: item.origin, image: item.image, categoryId: category.id, featured: index < 4, variants: { create: item.prices.map(([grams, price]) => ({ grams, label: grams === 1000 ? "1kg" : `${grams}g`, price, stock: 18 })) } } });
  }
  console.log("Development catalogue seeded.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => db.$disconnect());
