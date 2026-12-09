import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/client";
import { syncPartnerSalonToDb } from "../lib/partner-sync";
import { ensureSalonAccountsAndStaff } from "../lib/salon-provisioning";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as any);

const PARTNER_SALONS = [
  {
    slug: "waleed-el-jezery-mall-arab",
    name: "Waleed El-Jezery Luxury Salon — Mall of Arabia",
    nameAr: "صالون وليد الجزيري VIP (فرع مول العرب - الشيخ زايد)",
    gender: "MENS",
    subCategory: "حلاقة VIP وعرسان",
    description:
      "الوجهة الملكية الأولى للرجل في الشيخ زايد أمام مول العرب — حلاقة VIP، تجهيز عرسان بغرفة خاصة، وعناية متكاملة بالبشرة والشعر.",
    phone: "01116050100",
    whatsapp: "01116050100",
    address: "284 المحور المركزي أمام مول العرب، الشيخ زايد / 6 أكتوبر، الجيزة",
    city: "الشيخ زايد",
    openTime: "10:00 AM",
    closeTime: "02:00 AM",
    workDays: "sat,sun,mon,tue,wed,thu,fri",
    rating: 4.98,
    reviewCount: 412,
    logoUrl: "/salons/waleed-logo.jpg",
    coverUrl: "/salons/waleed-hero.jpg",
    websiteUrl: "https://waleedaljezery.vercel.app",
    partnerAppUrl: "https://waleedaljezery.vercel.app",
    partnerBranchId: "br_8eff3cd113ae786b",
    partnerBranchCode: "BR-MALL-ARAB",
    sortOrder: 1,
    isFeatured: true,
    isActive: true,
  },
  {
    slug: "waleed-el-jezery-mehwar",
    name: "Waleed El-Jezery Luxury Salon — Central Mehwar",
    nameAr: "صالون وليد الجزيري VIP (فرع المحور المركزي - 6 أكتوبر)",
    gender: "MENS",
    subCategory: "حلاقة VIP وعرسان",
    description:
      "فرع المحور المركزي بـ 6 أكتوبر — أحدث قصات الشعر، تحديد اللحية بالبخار، باكدجات العرسان الملكية، وبروتين الشعر.",
    phone: "01124366663",
    whatsapp: "01124366663",
    address: "الوحدات 281-282 موازي للمحور المركزي، الحي السابع / الأول، 6 أكتوبر",
    city: "6 أكتوبر",
    openTime: "10:00 AM",
    closeTime: "02:00 AM",
    workDays: "sat,sun,mon,tue,wed,thu,fri",
    rating: 4.96,
    reviewCount: 285,
    logoUrl: "/salons/waleed-logo.jpg",
    coverUrl: "/salons/waleed-hero.jpg",
    websiteUrl: "https://waleedaljezery.vercel.app",
    partnerAppUrl: "https://waleedaljezery.vercel.app",
    partnerBranchId: "br_5d870c2f3889a9c5",
    partnerBranchCode: "BR-MEHWAR",
    sortOrder: 2,
    isFeatured: true,
    isActive: true,
  },
  {
    slug: "waleed-el-jezery-26-july",
    name: "Waleed El-Jezery Luxury Salon — 26 July Corridor",
    nameAr: "صالون وليد الجزيري VIP (فرع محور 26 يوليو - مول المرشدي)",
    gender: "MENS",
    subCategory: "حلاقة VIP وعرسان",
    description:
      "فرع محور 26 يوليو أمام مول المرشدي — خدمة سريعة فاخرة، تصفيف شعر، حمام كريم وبخار وتنظيف بشرة للرجال.",
    phone: "01116050100",
    whatsapp: "01116050100",
    address: "محور 26 يوليو أمام مول المرشدي مباشرة، الجيزة",
    city: "الشيخ زايد",
    openTime: "10:00 AM",
    closeTime: "02:00 AM",
    workDays: "sat,sun,mon,tue,wed,thu,fri",
    rating: 4.95,
    reviewCount: 194,
    logoUrl: "/salons/waleed-logo.jpg",
    coverUrl: "/salons/waleed-hero.jpg",
    websiteUrl: "https://waleedaljezery.vercel.app",
    partnerAppUrl: "https://waleedaljezery.vercel.app",
    partnerBranchId: "br_0a948e11617a9e0c",
    partnerBranchCode: "BR-26-JULY",
    sortOrder: 3,
    isFeatured: true,
    isActive: true,
  },
  {
    slug: "hammam-el-basha-ladies",
    name: "Hammam El Basha - Ladies Spa & Beauty Center",
    nameAr: "حمام الباشا (حريمي وسبا VIP)",
    gender: "WOMENS",
    subCategory: "حمام مغربي وسبا للسيدات",
    description:
      "أكبر وأرقى مركز حمام مغربي وتركي وسبا وتجميل متكامل للسيدات فقط — خصوصية كاملة، عناية بالعرايس، ومساج استرخائي.",
    phone: "01556782015",
    whatsapp: "01556782015",
    address: "84 ترعة الجبل، كينج بارك مول، أمام مستشفى سان بولا، حدائق القبة، القاهرة",
    city: "القاهرة",
    openTime: "11:00 AM",
    closeTime: "11:00 PM",
    workDays: "sat,sun,mon,tue,wed,thu,fri",
    rating: 4.97,
    reviewCount: 420,
    logoUrl: "/salons/hammam-logo.jpg",
    coverUrl: "/salons/hammam-hero.jpg",
    websiteUrl: "https://hammamelbasha.com",
    partnerAppUrl: "https://hammamelbasha.com",
    partnerBranchId: "cmw8ihktt0001mon7ybktnz7z",
    partnerBranchCode: "BR-HAMMAM-WOMEN",
    sortOrder: 4,
    isFeatured: true,
    isActive: true,
  },
  {
    slug: "dakn-el-basha",
    name: "Dakn El Basha - Men's Luxury Salon",
    nameAr: "صالون دقن الباشا (رجالي VIP)",
    gender: "MENS",
    subCategory: "حلاقة رجالي وسبا الباشا",
    description:
      "صالون دقن الباشا الملكي بحدائق القبة — حلاقة وتدريج عصري، رسم لحية بالموس، حمامات بخار، وبروتين الشعر للرجال.",
    phone: "01210103025",
    whatsapp: "01210103025",
    address: "73 شارع ترعة الجبل، أمام مستشفى سان بول، حدائق القبة، القاهرة",
    city: "القاهرة",
    openTime: "12:00 PM",
    closeTime: "02:00 AM",
    workDays: "sat,sun,mon,tue,wed,thu,fri",
    rating: 4.94,
    reviewCount: 315,
    logoUrl: "/salons/dakn-logo.jpg",
    coverUrl: "/salons/dakn-hero.jpg",
    websiteUrl: "https://hammamelbasha.com",
    partnerAppUrl: "https://hammamelbasha.com",
    partnerBranchId: "cmw8ihkr90000mon7wb3kmpx3",
    partnerBranchCode: "BR-DAKN-MEN",
    sortOrder: 5,
    isFeatured: true,
    isActive: true,
  },
  {
    slug: "care-in-cave",
    name: "Care In Cave VIP - Skin Care & Laser Lounge",
    nameAr: "مركز كير إن كيف VIP للعناية بالبشرة والليزر",
    gender: "BOTH",
    subCategory: "عناية بالبشرة وليزر وهيدرافيشال",
    description:
      "مركز كير إن كيف للعناية المتقدمة بالبشرة، جلسات الهيدرافيشال، الليزر، والميكروبليدنج للرجال والسيدات بأحدث التقنيات.",
    phone: "01210103025",
    whatsapp: "01210103025",
    address: "73 شارع ترعة الجبل، أمام مستشفى سان بول، حدائق القبة، القاهرة",
    city: "القاهرة",
    openTime: "12:00 PM",
    closeTime: "11:00 PM",
    workDays: "sat,sun,mon,tue,wed,thu,fri",
    rating: 4.92,
    reviewCount: 168,
    logoUrl: "/salons/careincave-logo.jpg",
    coverUrl: "/salons/careincave-hero.jpg",
    websiteUrl: "https://hammamelbasha.com",
    partnerAppUrl: "https://hammamelbasha.com",
    partnerBranchId: "cmwu7dxzg000084n73texitbw",
    partnerBranchCode: "BR-NEWSKIN",
    sortOrder: 6,
    isFeatured: true,
    isActive: true,
  },
  {
    slug: "saddam-nasr-city",
    name: "Saddam Barber Shop - Nasr City VIP",
    nameAr: "صالون حلاقة صدام VIP (فرع مدينة نصر)",
    gender: "MENS",
    subCategory: "حلاقة VIP وعناية بالرجل",
    description:
      "صالون حلاقة صدام VIP الملكي بمدينة نصر — أحدث قصات الشعر، رسم اللحية بالموس الإيطالي، وعلاجات البروتين وباقات العرسان.",
    phone: "01121537537",
    whatsapp: "01121537537",
    address: "28 شارع مصطفى حمام، متفرع من عباس العقاد، أمام أبو العز السوري، مدينة نصر",
    city: "القاهرة",
    openTime: "12:00 PM",
    closeTime: "02:00 AM",
    workDays: "sat,sun,mon,tue,wed,thu,fri",
    rating: 4.95,
    reviewCount: 384,
    logoUrl: "/salons/saddam-logo.jpg",
    coverUrl: "/salons/saddam-logo.jpg",
    websiteUrl: "https://saddam-two.vercel.app",
    partnerAppUrl: "https://saddam-two.vercel.app",
    partnerBranchId: "cmw7q6vba0001vgn7dl0knq03",
    partnerBranchCode: "BR-NASR-CITY",
    sortOrder: 7,
    isFeatured: true,
    isActive: true,
  },
  {
    slug: "saddam-hadayek-el-qobba",
    name: "Saddam Barber Shop - Hadayek El Qobba",
    nameAr: "صالون حلاقة صدام VIP (فرع حدائق القبة)",
    gender: "MENS",
    subCategory: "حلاقة VIP وعناية بالرجل",
    description:
      "فرع صالون صدام VIP بحدائق القبة — أحدث قصات الشعر العصرية، نحت اللحى، حمامات البخار، وعلاجات الشعر والبشرة.",
    phone: "01121537537",
    whatsapp: "01121537537",
    address: "87 شارع مصر والسودان، حدائق القبة، القاهرة",
    city: "القاهرة",
    openTime: "12:00 PM",
    closeTime: "02:00 AM",
    workDays: "sat,sun,mon,tue,wed,thu,fri",
    rating: 4.9,
    reviewCount: 265,
    logoUrl: "/salons/saddam-logo.jpg",
    coverUrl: "/salons/saddam-logo.jpg",
    websiteUrl: "https://saddam-two.vercel.app",
    partnerAppUrl: "https://saddam-two.vercel.app",
    partnerBranchId: "cmw7q6qwv0000vgn7lto1fbpe",
    partnerBranchCode: "BR-KOBBA",
    sortOrder: 8,
    isFeatured: true,
    isActive: true,
  },
  {
    slug: "hakim-beauty-salon",
    name: "Beauty Salon Hakim VIP - Ladies",
    nameAr: "بيوتي صالون حكيم للسيدات VIP (حدائق القبة)",
    gender: "WOMENS",
    subCategory: "بيوتي صالون وتجهيز عرايس للسيدات",
    description:
      "بيوتي صالون حكيم للسيدات VIP بحدائق القبة — صبغات إيطالية بدون أمونيا، هيدرافيشال، بروتين وفيلم العرايس، باديكير وأظافر، وحمام مغربي بخصوصية تامة.",
    phone: "01145899775",
    whatsapp: "01145899775",
    address: "37 شارع الجراج، متفرع من شارع مصر والسودان، حدائق القبة، القاهرة",
    city: "القاهرة",
    openTime: "11:00 AM",
    closeTime: "11:00 PM",
    workDays: "sat,sun,tue,wed,thu,fri",
    rating: 4.96,
    reviewCount: 248,
    logoUrl: "/salons/hakim-logo.jpg",
    coverUrl: "/salons/covers/cover-hair-beauty.jpg",
    websiteUrl: "https://hakim-rho.vercel.app",
    partnerAppUrl: "https://hakim-rho.vercel.app",
    partnerBranchId: "cmx5nknub00009cn7dl15lg8e",
    partnerBranchCode: "BR-HAKIM-KOBBA",
    sortOrder: 9,
    isFeatured: true,
    isActive: true,
  },
  {
    slug: "steve-hadayek-el-qobba",
    name: "Steve Barber Lounge VIP - Hadayek El Qobba",
    nameAr: "صالون ستيف للرجال VIP (حدائق القبة)",
    gender: "MENS",
    subCategory: "حلاقة عصرية وتجهيز عرسان",
    description:
      "صالون ستيف للرجال VIP بحدائق القبة دير الملاك — قص وتدريج عالمي، رسم لحية بالبخار، هيدرافيشال 9 مراحل، وبروتين وحمام مغربي.",
    phone: "01229922695",
    whatsapp: "01229922695",
    address: "2 شارع أحمد عيسى، منطقة دير الملاك، حدائق القبة، القاهرة",
    city: "القاهرة",
    openTime: "01:00 PM",
    closeTime: "01:00 AM",
    workDays: "sat,sun,tue,wed,thu,fri",
    rating: 4.93,
    reviewCount: 210,
    logoUrl: "/salons/steve-logo.jpg",
    coverUrl: "/salons/steve-logo.jpg",
    websiteUrl: "https://steve-wine.vercel.app",
    partnerAppUrl: "https://steve-wine.vercel.app",
    partnerBranchId: "cmx5ic2bm000014n75q94mu0o",
    partnerBranchCode: "BR-STEVE-KOBBA",
    sortOrder: 10,
    isFeatured: true,
    isActive: true,
  },
];

// Fallback Neon DB URLs ONLY for offline/402 Vercel apps during sync script execution
const OFFLINE_NEON_FALLBACK: Record<string, string> = {
  "hakim-beauty-salon":
    "postgresql://neondb_owner:npg_9lVqvbQngWE7@ep-patient-dew-bggte7a0-pooler.c-9.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
  "steve-hadayek-el-qobba":
    "postgresql://neondb_owner:npg_eMqLOnf5UJH3@ep-sweet-cake-bh5mazdw-pooler.c-10.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
};

async function fallbackSeedFromPartnerDb(salon: any, dbUrl: string) {
  const remotePool = new Pool({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  try {
    const { rows: svcs } = await remotePool.query(
      'SELECT "nameAr", "nameEn", price, "durationMinutes", description FROM "Service" WHERE "isActive" = true ORDER BY "sortOrder" ASC, price ASC'
    );
    const { rows: specs } = await remotePool.query(
      'SELECT name, title, rating FROM "Specialist" WHERE "isActive" = true ORDER BY "chairNumber" ASC'
    );

    const existingSvcs = await (prisma as any).service.findMany({ where: { salonId: salon.id } });
    const svcByName = new Map<string, any>(existingSvcs.map((x: any) => [String(x.nameAr || x.name).trim(), x]));
    for (let i = 0; i < svcs.length; i++) {
      const sv = svcs[i];
      const key = String(sv.nameAr).trim();
      const found = svcByName.get(key);
      if (found) {
        await (prisma as any).service.update({
          where: { id: found.id },
          data: { price: Number(sv.price), duration: Number(sv.durationMinutes || 30), description: sv.description || null, sortOrder: i, isActive: true },
        });
      } else {
        await (prisma as any).service.create({
          data: {
            salonId: salon.id,
            name: sv.nameEn || sv.nameAr,
            nameAr: sv.nameAr,
            description: sv.description || null,
            gender: salon.gender,
            price: Number(sv.price),
            duration: Number(sv.durationMinutes || 30),
            sortOrder: i,
            isActive: true,
          },
        });
      }
    }

    const existingSpecs = await (prisma as any).staffMember.findMany({ where: { salonId: salon.id } });
    const specByName = new Map<string, any>(existingSpecs.map((x: any) => [String(x.name).trim(), x]));
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      if (!specByName.has(String(sp.name).trim())) {
        await (prisma as any).staffMember.create({
          data: {
            salonId: salon.id,
            name: sp.name,
            nameAr: sp.name,
            title: sp.title || "متخصص VIP",
            gender: salon.gender === "WOMENS" ? "FEMALE" : "MALE",
            rating: Number(sp.rating || 4.9),
            sortOrder: i,
            isActive: true,
          },
        });
      }
    }
    return { syncedServices: svcs.length, syncedStaff: specs.length };
  } finally {
    await remotePool.end();
  }
}

async function main() {
  console.log("🔗 Syncing Real Orca Partner Salons into Meraya...");

  for (const data of PARTNER_SALONS) {
    const salon = await (prisma as any).salon.upsert({
      where: { slug: data.slug },
      update: data,
      create: data,
    });

    await ensureSalonAccountsAndStaff(prisma, salon);

    const liveRes = await syncPartnerSalonToDb(prisma, salon);
    if (liveRes.online) {
      console.log(
        `  ⚡ LIVE SYNCED: ${salon.nameAr} -> ${liveRes.syncedServices} services, ${liveRes.syncedStaff} specialists (${salon.partnerAppUrl})`
      );
    } else if (OFFLINE_NEON_FALLBACK[salon.slug]) {
      const fb = await fallbackSeedFromPartnerDb(salon, OFFLINE_NEON_FALLBACK[salon.slug]);
      console.log(
        `  💾 DB FALLBACK SYNCED (site paused 402): ${salon.nameAr} -> ${fb.syncedServices} services, ${fb.syncedStaff} specialists`
      );
    } else {
      console.log(`  ⚠️ Registered without live reach: ${salon.nameAr}`);
    }
  }

  const total = await (prisma as any).salon.count({ where: { isActive: true } });
  await (prisma as any).setting.upsert({
    where: { key: "stat_salons" },
    update: { value: `${total}+ مركز` },
    create: { key: "stat_salons", value: `${total}+ مركز` },
  });

  console.log(`\n✅ DONE! Total active salons in Meraya: ${total}`);
}

main()
  .catch((err) => {
    console.error("Sync failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
    process.exit(0);
  });
