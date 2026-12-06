import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/client";
import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";
import { buildTempAvatar } from "../lib/avatars";
import { ensureSalonAccountsAndStaff } from "../lib/salon-provisioning";
import { getCoverForSubCategory } from "../lib/role-routing";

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

const UNISEX_DIRECTORY_IDS = new Set([
  "zo_01", // Alfred & Mina Beauty Salon (unisex hair & styling)
  "zo_02", // Kriss Beauty Salons (unisex hair & care)
  "zo_03", // 5 Beauty Spa (spa, massage, skincare)
  "zo_04", // Moscow Colors Beauty Lounge & Spa (hair & spa)
  "zo_07", // Sense Beauty Salon (hair & styling)
  "zo_08", // Lavish Beauty Salon (hair & styling)
  "zo_11", // Glow Maher Derke (unisex hair & styling)
  "zo_15", // Shamah Clinics (medical laser, skincare & filler)
  "zo_16", // Instyle Beauty Salons and Spa ("قسم سيدات/محجبات وقسم رجال")
  "zo_24", // Güzell Clinic (medical dermatology & laser clinic)
]);

const REAL_SALON_COVERS: Record<string, string> = {
  "alfred-and-mina-beauty-salon": "/salons/covers/cover-alfred-and-mina.jpg",
  "shamah-clinics-sheikh-zayed": "/salons/covers/cover-shamah-clinics.jpg",
  "5-beauty-spa": "/salons/covers/cover-5beauty.jpg",
  "inas-khedr-hair-salon": "/salons/covers/cover-inas-khedr.jpg",
};

function getPioneerAssets(slug: string, gender: string, subCategory?: string | null) {
  const s = slug.toLowerCase();
  if (s.includes("dakn")) {
    return { logoUrl: "/salons/dakn-logo.jpg", coverUrl: "/salons/dakn-hero.jpg" };
  }
  if (s.includes("hammam")) {
    return { logoUrl: "/salons/hammam-logo.jpg", coverUrl: "/salons/hammam-hero.jpg" };
  }
  if (s.includes("saddam")) {
    return { logoUrl: "/salons/saddam-logo.jpg", coverUrl: "/salons/dakn-hero.jpg" };
  }
  return {
    logoUrl: null,
    coverUrl: getCoverForSubCategory(subCategory, gender, 0),
  };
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

  // Update existing pioneer salons with proper logos/covers + 6 RBAC role accounts & 3 specialists
  const existingSalons = await (prisma as any).salon.findMany();
  for (const s of existingSalons) {
    const assets = getPioneerAssets(s.slug, s.gender, s.subCategory);
    const patch: any = {};
    if (!s.logoUrl && assets.logoUrl) patch.logoUrl = assets.logoUrl;
    if (
      !s.coverUrl ||
      (!s.slug.toLowerCase().includes("hammam") &&
        (s.coverUrl.includes("hammam") || s.coverUrl === "/salons/covers/cover-spa.jpg"))
    ) {
      patch.coverUrl = assets.coverUrl;
    }
    if (Object.keys(patch).length > 0) {
      await (prisma as any).salon.update({ where: { id: s.id }, data: patch });
    }
    await ensureSalonAccountsAndStaff(prisma, s);
  }
  console.log(`✓ Synced RBAC roles (6 accounts + 3 specialists) for ${existingSalons.length} existing salons.`);

  // Import 30 Zayed & October Centers with generated Logos + Category Covers
  const jsonPath = path.join(__dirname, "zayed_october_records.json");
  const records = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
  const usedSlugs = new Set<string>(existingSalons.map((s: any) => s.slug));

  let imported = 0;
  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    let slug = slugify(rec.en_name, rec.id);
    if (usedSlugs.has(slug)) {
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

    const cleanLogoSlug = slug.replace(/-+$/, "");
    const logoFile = fs.existsSync(path.join(process.cwd(), "public", "salons", "logos", `${slug}.png`))
      ? `${slug}.png`
      : fs.existsSync(path.join(process.cwd(), "public", "salons", "logos", `${cleanLogoSlug}.png`))
        ? `${cleanLogoSlug}.png`
        : null;
    const logoUrl = logoFile ? `/salons/logos/${logoFile}` : null;
    const targetGender = UNISEX_DIRECTORY_IDS.has(rec.id) ? "BOTH" : "WOMENS";
    const coverUrl = REAL_SALON_COVERS[cleanLogoSlug] || REAL_SALON_COVERS[slug] || getCoverForSubCategory(subcat, targetGender, i);

    const salon = await (prisma as any).salon.upsert({
      where: { slug },
      update: {
        name: rec.en_name || rec.name,
        nameAr: rec.ar_name || rec.name,
        gender: targetGender,
        city: rec.area,
        subCategory: subcat,
        address: rec.address || rec.area,
        phone: primaryPhone,
        whatsapp: primaryPhone,
        instagramUrl: rec.ig_url || null,
        facebookUrl: rec.fb_url || null,
        websiteUrl: rec.web_url || null,
        description: descParts.join(" "),
        logoUrl,
        coverUrl,
      },
      create: {
        name: rec.en_name || rec.name,
        nameAr: rec.ar_name || rec.name,
        slug,
        gender: targetGender,
        subCategory: subcat,
        city: rec.area,
        address: rec.address || rec.area,
        phone: primaryPhone,
        whatsapp: primaryPhone,
        instagramUrl: rec.ig_url || null,
        facebookUrl: rec.fb_url || null,
        websiteUrl: rec.web_url || null,
        description: descParts.join(" "),
        logoUrl,
        coverUrl,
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

    await ensureSalonAccountsAndStaff(prisma, salon);
    imported++;
  }

  // Update Landing stats dynamically
  const totalActive = await (prisma as any).salon.count({ where: { isActive: true } });
  await (prisma as any).setting.upsert({
    where: { key: "stat_salons" },
    update: { value: `${totalActive}+ مركز` },
    create: { key: "stat_salons", value: `${totalActive}+ مركز` },
  });

  console.log(`✅ Imported/updated ${imported} Zayed & October centers with logos, covers, and 6 RBAC accounts each. Total active salons: ${totalActive}`);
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
