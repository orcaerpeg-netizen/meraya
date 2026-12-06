import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/client";
import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";
import { buildTempAvatar } from "../lib/avatars";

dotenv.config();

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://neondb_owner:npg_BdJcAzL70bfl@ep-rapid-bird-bhvq94od-pooler.c-10.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as any);

function slugify(input: string, fallbackId: string): string {
  const base = (input || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  return base || fallbackId.replace(/_/g, "-");
}

function estimatePrice(idx: number, subcat: string): number {
  if (subcat.includes("طبي")) return [450, 750, 1200, 600][idx % 4];
  if (subcat.includes("سبا")) return [350, 500, 650, 400][idx % 4];
  if (subcat.includes("أظافر")) return [220, 320, 400, 260][idx % 4];
  return [250, 400, 550, 300][idx % 4];
}

async function ensureSalonAccounts(salon: { id: string; slug: string; nameAr: string | null; name: string; gender: string }) {
  const display = salon.nameAr || salon.name;
  const isLadies = salon.gender === "WOMENS";
  const templates = [
    {
      username: salon.slug,
      password: "123456789",
      pinCode: "157230",
      name: `مدير ${display}`,
      title: "أدمن المركز",
      role: "SALON_ADMIN",
      avatarUrl: buildTempAvatar(display, 0),
    },
    {
      username: `${salon.slug}-rec`,
      password: "123456789",
      pinCode: "111111",
      name: isLadies ? "سارة (الاستقبال)" : "أحمد (الاستقبال)",
      title: "الاستقبال والكاشير",
      role: "RECEPTIONIST",
      avatarUrl: buildTempAvatar(isLadies ? "س" : "أ", 1),
    },
    {
      username: `${salon.slug}-pro`,
      password: "123456789",
      pinCode: "222222",
      name: isLadies ? "نور (تجميل وشعر)" : "كريم (كبير المصففين)",
      title: isLadies ? "أخصائية تجميل وشعر" : "مصفف أول",
      role: "STAFF",
      avatarUrl: buildTempAvatar(isLadies ? "ن" : "ك", 2),
    },
  ];

  for (const acc of templates) {
    await (prisma as any).user.upsert({
      where: { username: acc.username },
      update: {
        salonId: salon.id,
        role: acc.role,
        title: acc.title,
      },
      create: {
        ...acc,
        salonId: salon.id,
        isActive: true,
      },
    });
  }
}

async function main() {
  console.log("👑 Ensuring Maestro Owner account...");
  await (prisma as any).user.upsert({
    where: { username: "maestro" },
    update: {
      password: "123456789",
      pinCode: "157230",
      role: "OWNER",
      isActive: true,
      salonId: null,
      title: "المالك الأساسي (المايسترو)",
      avatarUrl: buildTempAvatar("M", 2),
    },
    create: {
      username: "maestro",
      password: "123456789",
      pinCode: "157230",
      name: "المايسترو",
      title: "المالك الأساسي (المايسترو)",
      role: "OWNER",
      salonId: null,
      isActive: true,
      avatarUrl: buildTempAvatar("M", 2),
    },
  });

  // Update existing pioneer salons with city + unified accounts
  const existingSalons = await (prisma as any).salon.findMany();
  for (const s of existingSalons) {
    await ensureSalonAccounts(s);
  }
  console.log(`✓ Synced accounts for ${existingSalons.length} existing salons.`);

  // Import 30 Zayed & October Centers
  const jsonPath = path.join(__dirname, "zayed_october_records.json");
  const records = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
  const usedSlugs = new Set<string>(existingSalons.map((s: any) => s.slug));

  let imported = 0;
  for (const rec of records) {
    let slug = slugify(rec.en_name, rec.id);
    if (usedSlugs.has(slug)) {
      // Check if it already belongs to this record name
      const existing = existingSalons.find((s: any) => s.slug === slug);
      if (!existing || (existing.name !== rec.en_name && existing.nameAr !== rec.ar_name)) {
        slug = `${slug}-${rec.id.replace("zo_", "")}`;
      }
    }
    usedSlugs.add(slug);

    const primaryPhone = (rec.mobiles && rec.mobiles[0]) || (rec.phones && rec.phones[0]) || null;
    const subcat: string = rec.subcat || "صالون شعر وتجميل";
    const descParts = [
      `${subcat} معتمد في ${rec.area}.`,
      rec.services ? `الخدمات: ${rec.services}.` : "",
      rec.prices && !rec.prices.includes("غير متوفر") ? rec.prices : "",
    ].filter(Boolean);

    const salon = await (prisma as any).salon.upsert({
      where: { slug },
      update: {
        name: rec.en_name || rec.name,
        nameAr: rec.ar_name || rec.name,
        city: rec.area,
        subCategory: subcat,
        address: rec.address || rec.area,
        phone: primaryPhone,
        whatsapp: primaryPhone,
        instagramUrl: rec.ig_url || null,
        facebookUrl: rec.fb_url || null,
        websiteUrl: rec.web_url || null,
        description: descParts.join(" "),
      },
      create: {
        name: rec.en_name || rec.name,
        nameAr: rec.ar_name || rec.name,
        slug,
        gender: "WOMENS",
        subCategory: subcat,
        city: rec.area,
        address: rec.address || rec.area,
        phone: primaryPhone,
        whatsapp: primaryPhone,
        instagramUrl: rec.ig_url || null,
        facebookUrl: rec.fb_url || null,
        websiteUrl: rec.web_url || null,
        description: descParts.join(" "),
        openTime: "10:00",
        closeTime: "22:00",
        workDays: "sat,sun,mon,tue,wed,thu,fri",
        rating: rec.rating_num && rec.rating_num > 0 ? rec.rating_num : 4.85,
        reviewCount: rec.rating_num && rec.rating_num > 0 ? 48 : 24,
        isActive: true,
        isFeatured: rec.num <= 6,
        sortOrder: 10 + (rec.num || 0),
      },
    });

    // Seed services if salon currently has none
    const svcCount = await (prisma as any).service.count({ where: { salonId: salon.id } });
    if (svcCount === 0 && rec.services) {
      const items = String(rec.services)
        .split(/[،,]/)
        .map((s: string) => s.trim())
        .filter((s: string) => s.length >= 2)
        .slice(0, 5);
      for (let idx = 0; idx < items.length; idx++) {
        await (prisma as any).service.create({
          data: {
            salonId: salon.id,
            name: items[idx],
            nameAr: items[idx],
            gender: "WOMENS",
            duration: 45,
            price: estimatePrice(idx, subcat),
            isActive: true,
            sortOrder: idx,
          },
        });
      }
    }

    // Seed display staff members if salon has none
    const stfCount = await (prisma as any).staffMember.count({ where: { salonId: salon.id } });
    if (stfCount === 0) {
      await (prisma as any).staffMember.createMany({
        data: [
          {
            salonId: salon.id,
            name: "فريق العمل الأول",
            title: subcat,
            gender: "FEMALE",
            avatarUrl: buildTempAvatar("ف", 1),
            rating: 4.9,
            isActive: true,
          },
          {
            salonId: salon.id,
            name: "أخصائية VIP",
            title: "عناية متخصصة",
            gender: "FEMALE",
            avatarUrl: buildTempAvatar("V", 2),
            rating: 4.95,
            isActive: true,
          },
        ],
      });
    }

    await ensureSalonAccounts(salon);
    imported++;
  }

  // Update Landing stats dynamically
  const totalActive = await (prisma as any).salon.count({ where: { isActive: true } });
  await (prisma as any).setting.upsert({
    where: { key: "stat_salons" },
    update: { value: `${totalActive}+ مركز` },
    create: { key: "stat_salons", value: `${totalActive}+ مركز` },
  });

  console.log(`✅ Imported/updated ${imported} Zayed & October centers. Total active salons: ${totalActive}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
