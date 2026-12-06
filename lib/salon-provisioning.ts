import { buildTempAvatar } from "./avatars";

export interface ProvisionSalonInput {
  id: string;
  slug: string;
  name: string;
  nameAr?: string | null;
  gender: string;
  subCategory?: string | null;
}

/**
 * Ensures every salon has:
 * - At least 3 active StaffMember chairs/specialists
 * - 6 dynamic staff user accounts:
 *   1x SALON_ADMIN (PIN: 157230)
 *   1x COORDINATOR (PIN: 111111)
 *   1x CASHIER     (PIN: 222222)
 *   3x SPECIALIST  (PINs: 333333, 444444, 555555) linked via staffMemberId
 * Unified default password "123456789" — admins & users can customize credentials anytime.
 */
export async function ensureSalonAccountsAndStaff(
  prisma: any,
  salon: ProvisionSalonInput
) {
  const display = salon.nameAr || salon.name;
  const isLadies = salon.gender === "WOMENS";
  const subcat = salon.subCategory || (isLadies ? "تجميل وعناية" : "حلاقة وعناية رجالية");

  // Clean up old legacy seeded accounts if present without touching customized accounts
  const legacyUsernames = [`${salon.slug}-rec`, `${salon.slug}-pro`];
  await prisma.user.deleteMany({
    where: {
      salonId: salon.id,
      username: { in: legacyUsernames },
    },
  });

  // 1. Ensure 3 StaffMember specialist chairs exist
  let staffList = await prisma.staffMember.findMany({
    where: { salonId: salon.id, isActive: true },
    orderBy: { createdAt: "asc" },
  });

  const specialistSeeds = isLadies
    ? [
        { name: "أخصائية 1 — نورهان", title: `أخصائية ${subcat}`, idx: 2 },
        { name: "أخصائية 2 — مريم", title: "عناية وخدمات VIP", idx: 3 },
        { name: "أخصائية 3 — هنا", title: "مصففة وتجميل", idx: 4 },
      ]
    : [
        { name: "متخصص 1 — كريم", title: "مصفف أول", idx: 2 },
        { name: "متخصص 2 — عمر", title: "خبير عناية وبشرة", idx: 3 },
        { name: "متخصص 3 — يوسف", title: "مصفف محترف", idx: 4 },
      ];

  while (staffList.length < 3) {
    const seed = specialistSeeds[staffList.length];
    const created = await prisma.staffMember.create({
      data: {
        salonId: salon.id,
        name: seed.name,
        title: seed.title,
        gender: isLadies ? "FEMALE" : "MALE",
        avatarUrl: buildTempAvatar(seed.name.replace(/^.*?—\s*/, ""), seed.idx),
        rating: 4.9,
        isActive: true,
      },
    });
    staffList.push(created);
  }

  // 2. Provision the 6 dynamic role accounts for this center
  const accounts = [
    {
      username: salon.slug,
      password: "123456789",
      pinCode: "157230",
      name: `أدمن ${display}`,
      title: "مدير المركز (Admin)",
      role: "SALON_ADMIN",
      staffMemberId: null as string | null,
      avatarUrl: buildTempAvatar(display, 0),
    },
    {
      username: `${salon.slug}-coord`,
      password: "123456789",
      pinCode: "111111",
      name: isLadies ? "سارة (المنسقة)" : "أحمد (المنسق)",
      title: "منسق الحجز والطاقم",
      role: "COORDINATOR",
      staffMemberId: null as string | null,
      avatarUrl: buildTempAvatar(isLadies ? "س" : "أ", 1),
    },
    {
      username: `${salon.slug}-pos`,
      password: "123456789",
      pinCode: "222222",
      name: isLadies ? "منى (الكاشير)" : "مصطفى (الكاشير)",
      title: "كاشير ونقطة البيع",
      role: "CASHIER",
      staffMemberId: null as string | null,
      avatarUrl: buildTempAvatar(isLadies ? "م" : "ص", 5),
    },
    {
      username: `${salon.slug}-sp1`,
      password: "123456789",
      pinCode: "333333",
      name: staffList[0].name,
      title: staffList[0].title || "متخصص 1",
      role: "SPECIALIST",
      staffMemberId: staffList[0].id,
      avatarUrl: staffList[0].avatarUrl || buildTempAvatar("1", 2),
    },
    {
      username: `${salon.slug}-sp2`,
      password: "123456789",
      pinCode: "444444",
      name: staffList[1].name,
      title: staffList[1].title || "متخصص 2",
      role: "SPECIALIST",
      staffMemberId: staffList[1].id,
      avatarUrl: staffList[1].avatarUrl || buildTempAvatar("2", 3),
    },
    {
      username: `${salon.slug}-sp3`,
      password: "123456789",
      pinCode: "555555",
      name: staffList[2].name,
      title: staffList[2].title || "متخصص 3",
      role: "SPECIALIST",
      staffMemberId: staffList[2].id,
      avatarUrl: staffList[2].avatarUrl || buildTempAvatar("3", 4),
    },
  ];

  for (const acc of accounts) {
    const existing = await prisma.user.findUnique({ where: { username: acc.username } });
    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          salonId: salon.id,
          role: acc.role,
          title: acc.title,
          staffMemberId: acc.staffMemberId ?? existing.staffMemberId,
        },
      });
    } else {
      await prisma.user.create({
        data: {
          ...acc,
          salonId: salon.id,
          isActive: true,
        },
      });
    }
  }
}
