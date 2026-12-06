export type MerayaRole =
  | "OWNER"
  | "SALON_ADMIN"
  | "COORDINATOR"
  | "CASHIER"
  | "SPECIALIST";

export interface SessionUserLike {
  id?: string;
  username?: string;
  name?: string;
  title?: string | null;
  role?: string | null;
  salonId?: string | null;
  staffMemberId?: string | null;
  avatarUrl?: string | null;
  salon?: {
    id: string;
    slug: string;
    name?: string | null;
    nameAr?: string | null;
    logoUrl?: string | null;
    coverUrl?: string | null;
    gender?: string | null;
  } | null;
}

export function normalizeRole(role?: string | null): MerayaRole {
  const upper = String(role || "SALON_ADMIN").toUpperCase();
  if (upper === "OWNER") return "OWNER";
  if (upper === "SALON_ADMIN" || upper === "ADMIN") return "SALON_ADMIN";
  if (upper === "COORDINATOR" || upper === "RECEPTIONIST" || upper === "RECEPTION") {
    return "COORDINATOR";
  }
  if (upper === "CASHIER") return "CASHIER";
  if (upper === "SPECIALIST" || upper === "STAFF" || upper === "DOCTOR") {
    return "SPECIALIST";
  }
  return "SALON_ADMIN";
}

export function getRoleLabelAr(role?: string | null): string {
  switch (normalizeRole(role)) {
    case "OWNER":
      return "المالك العام (المايسترو)";
    case "SALON_ADMIN":
      return "أدمن المركز";
    case "COORDINATOR":
      return "منسق الحجز والطاقم";
    case "CASHIER":
      return "كاشير ونقطة البيع";
    case "SPECIALIST":
      return "أخصائي / متخصص";
  }
}

export function getDashboardPathForUser(user?: SessionUserLike | null): string {
  if (!user) return "/admin";
  const role = normalizeRole(user.role);
  if (role === "OWNER" || role === "SALON_ADMIN") {
    return "/admin";
  }
  const slug = user.salon?.slug || "dakn-elbasha";
  if (role === "COORDINATOR") return `/salon/${slug}/coordinator`;
  if (role === "CASHIER") return `/salon/${slug}/pos`;
  if (role === "SPECIALIST") return `/salon/${slug}/chair`;
  return "/admin";
}

export function isAdminRole(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "OWNER" || r === "SALON_ADMIN";
}

export function canAccessRoleWorkspace(
  userRole: string | null | undefined,
  requiredRole: "COORDINATOR" | "CASHIER" | "SPECIALIST"
): boolean {
  const r = normalizeRole(userRole);
  if (r === "OWNER" || r === "SALON_ADMIN") return true;
  return r === requiredRole;
}

const COVER_POOLS = {
  clinic: [
    "/salons/covers/cover-clinic.jpg",
    "/salons/covers/cover-clinic-2.jpg",
    "/salons/covers/cover-clinic-3.jpg",
  ],
  nails: [
    "/salons/covers/cover-nails-lashes.jpg",
    "/salons/covers/cover-nails-2.jpg",
    "/salons/covers/cover-nails-3.jpg",
    "/salons/covers/cover-nails-4.jpg",
    "/salons/covers/cover-nails-5.jpg",
    "/salons/covers/cover-nails-6.jpg",
  ],
  spa: [
    "/salons/covers/cover-spa-1.jpg",
    "/salons/covers/cover-spa-2.jpg",
    "/salons/covers/cover-spa-3.jpg",
    "/salons/covers/cover-spa-4.jpg",
  ],
  hair: [
    "/salons/covers/cover-hair-beauty.jpg",
    "/salons/covers/cover-hair-4.jpg",
    "/salons/covers/cover-hair-6.jpg",
    "/salons/covers/cover-hair-7.jpg",
    "/salons/covers/cover-hair-8.jpg",
  ],
};

export function getCoverForSubCategory(
  subcat?: string | null,
  gender?: string | null,
  index = 0
): string {
  const s = (subcat || "").trim();
  if (s.includes("طبي") || s.includes("عيادة") || s.includes("ليزر")) {
    return COVER_POOLS.clinic[index % COVER_POOLS.clinic.length];
  }
  if (s.includes("أظافر") || s.includes("رموش")) {
    return COVER_POOLS.nails[index % COVER_POOLS.nails.length];
  }
  if (s.includes("سبا") || s.includes("حمام")) {
    return COVER_POOLS.spa[index % COVER_POOLS.spa.length];
  }
  if (gender === "MENS") {
    return "/salons/dakn-hero.jpg";
  }
  return COVER_POOLS.hair[index % COVER_POOLS.hair.length];
}
