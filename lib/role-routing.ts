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

export function getCoverForSubCategory(subcat?: string | null, gender?: string | null): string {
  const s = (subcat || "").trim();
  if (s.includes("طبي") || s.includes("عيادة") || s.includes("ليزر")) {
    return "/salons/covers/cover-clinic.jpg";
  }
  if (s.includes("أظافر") || s.includes("رموش")) {
    return "/salons/covers/cover-nails-lashes.jpg";
  }
  if (s.includes("سبا") || s.includes("حمام")) {
    return "/salons/covers/cover-spa.jpg";
  }
  if (gender === "MENS") {
    return "/salons/dakn-hero.jpg";
  }
  return "/salons/covers/cover-hair-beauty.jpg";
}
