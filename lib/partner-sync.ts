export interface PartnerSalonLike {
  id: string;
  slug: string;
  name: string;
  nameAr?: string | null;
  gender?: string | null;
  partnerAppUrl?: string | null;
  partnerBranchId?: string | null;
  partnerBranchCode?: string | null;
}

const HAMMAM_WOMEN_CATS = new Set([
  "BODY_CARE",
  "BODY_MASKS",
  "BROWS_LASHES",
  "EXTENSIONS",
  "LADIES_COLOR",
  "LADIES_FACIAL",
  "LADIES_HAIR",
  "LADIES_MASSAGE",
  "LADIES_SKIN",
  "LADIES_SKIN_CARE",
  "LADIES_SPA",
  "LADIES_TREATMENT",
  "MAKEUP",
  "NAILS",
  "WAXING",
]);

const CARE_IN_CAVE_CATS = new Set([
  "NEWSKIN_DERMA",
  "NEWSKIN_LASER",
  "NEWSKIN_MICRO",
  "NEWSKIN_PEDICURE",
]);

const DAKN_MEN_CATS = new Set([
  "BEARD",
  "COLOR_KERATIN",
  "HAIR",
  "MEN_SPA",
  "SKIN_CARE",
  "TREATMENT_HAIR",
]);

function normalizeBaseUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim().replace(/\/+$/, "");
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) return null;
  return trimmed;
}

export function resolveAbsoluteAssetUrl(baseUrl: string, assetPath?: string | null): string | null {
  if (!assetPath) return null;
  if (assetPath.startsWith("http://") || assetPath.startsWith("https://") || assetPath.startsWith("data:")) {
    return assetPath;
  }
  const clean = assetPath.startsWith("/") ? assetPath : `/${assetPath}`;
  return `${baseUrl}${clean}`;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 3200): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function filterPartnerServices(rawServices: any[], salon: PartnerSalonLike): any[] {
  const active = rawServices.filter((s) => s && s.isActive !== false);
  const branchId = salon.partnerBranchId || "";
  const branchCode = (salon.partnerBranchCode || "").toUpperCase();

  // If partner services explicitly carry branchId (Saddam, Waleed, Hakim, Steve)
  const hasBranchField = active.some((s) => Boolean(s.branchId));
  if (hasBranchField && branchId) {
    const byBranch = active.filter((s) => s.branchId === branchId);
    if (byBranch.length > 0) return byBranch;
  }

  // Category-based split for multi-brand Hammam / Dakn / Care in Cave platform
  if (branchCode === "BR-HAMMAM-WOMEN") {
    const matched = active.filter((s) => HAMMAM_WOMEN_CATS.has(String(s.category || "").toUpperCase()));
    if (matched.length > 0) return matched;
  } else if (branchCode === "BR-NEWSKIN") {
    const matched = active.filter((s) => CARE_IN_CAVE_CATS.has(String(s.category || "").toUpperCase()));
    if (matched.length > 0) return matched;
  } else if (branchCode === "BR-DAKN-MEN") {
    const matched = active.filter((s) => DAKN_MEN_CATS.has(String(s.category || "").toUpperCase()));
    if (matched.length > 0) return matched;
  }

  return active;
}

export function filterPartnerSpecialists(rawSpecs: any[], salon: PartnerSalonLike): any[] {
  const active = rawSpecs.filter((s) => s && s.isActive !== false);
  if (salon.partnerBranchId) {
    const byBranch = active.filter((s) => s.branchId === salon.partnerBranchId);
    if (byBranch.length > 0) return byBranch;
  }
  return active;
}

export async function fetchLivePartnerSnapshot(salon: PartnerSalonLike, timeoutMs = 3500) {
  const baseUrl = normalizeBaseUrl(salon.partnerAppUrl);
  if (!baseUrl) return null;

  const [specsRes, servicesRes, branchesRes] = await Promise.all([
    fetchJsonWithTimeout(`${baseUrl}/api/specialists`, timeoutMs),
    fetchJsonWithTimeout(`${baseUrl}/api/services`, timeoutMs),
    fetchJsonWithTimeout(`${baseUrl}/api/branches`, timeoutMs),
  ]);

  if (!specsRes && !servicesRes && !branchesRes) {
    return null;
  }

  const rawSpecs = Array.isArray(specsRes) ? specsRes : specsRes?.specialists || [];
  const rawServices = Array.isArray(servicesRes) ? servicesRes : servicesRes?.services || [];
  const rawBranches = Array.isArray(branchesRes) ? branchesRes : branchesRes?.branches || [];

  const matchedBranch =
    rawBranches.find((b: any) => b.id === salon.partnerBranchId || (salon.partnerBranchCode && b.code === salon.partnerBranchCode)) ||
    null;

  const specs = filterPartnerServicesOrSpecs(rawSpecs, salon, "SPECS");
  const svcs = filterPartnerServicesOrSpecs(rawServices, salon, "SERVICES");

  return {
    online: true,
    baseUrl,
    branch: matchedBranch,
    specialists: specs.map((sp: any) => ({
      id: sp.id,
      name: sp.name,
      title: sp.title || "متخصص VIP",
      avatarUrl: resolveAbsoluteAssetUrl(baseUrl, sp.photo),
      chairNumber: sp.chairNumber ?? null,
      status: sp.status || "AVAILABLE",
      rating: Number(sp.rating || 4.9),
      live: true,
    })),
    services: svcs.map((sv: any) => ({
      id: sv.id,
      name: sv.nameEn || sv.nameAr,
      nameAr: sv.nameAr,
      description: sv.description || null,
      price: Number(sv.price || 0),
      duration: Number(sv.durationMinutes || 30),
      imageUrl: resolveAbsoluteAssetUrl(baseUrl, sv.image),
      live: true,
    })),
  };
}

function filterPartnerServicesOrSpecs(list: any[], salon: PartnerSalonLike, kind: "SPECS" | "SERVICES") {
  if (kind === "SPECS") return filterPartnerSpecialists(list, salon);
  return filterPartnerServices(list, salon);
}

export async function forwardBookingToPartner(
  salon: PartnerSalonLike,
  bookingPayload: {
    appointmentNo: string;
    customerName: string;
    customerPhone: string;
    customerEmail?: string | null;
    date: string;
    timeSlot: string;
    notes?: string | null;
    serviceNames: string[];
    totalPrice: number;
    staffName?: string | null;
  }
): Promise<{ synced: boolean; partnerBookingId?: string; partnerBookingNumber?: string; error?: string }> {
  const baseUrl = normalizeBaseUrl(salon.partnerAppUrl);
  if (!baseUrl || !salon.partnerBranchId) {
    return { synced: false };
  }

  try {
    // Match remote service objects by Arabic title when available
    const servicesData = await fetchJsonWithTimeout(`${baseUrl}/api/services`, 2800);
    const rawServices = Array.isArray(servicesData) ? servicesData : servicesData?.services || [];
    const branchServices = filterPartnerServices(rawServices, salon);

    const matchedServices = branchServices
      .filter((rs: any) =>
        bookingPayload.serviceNames.some(
          (n) => n && rs.nameAr && (rs.nameAr.trim() === n.trim() || rs.nameAr.includes(n.trim()) || n.trim().includes(rs.nameAr.trim()))
        )
      )
      .map((rs: any) => ({
        id: rs.id,
        nameAr: rs.nameAr,
        price: Number(rs.price || 0),
        durationMinutes: Number(rs.durationMinutes || 30),
      }));

    // Match specialist by name if selected
    let partnerSpecialistId: string | null = null;
    if (bookingPayload.staffName) {
      const specsData = await fetchJsonWithTimeout(`${baseUrl}/api/specialists`, 2500);
      const rawSpecs = Array.isArray(specsData) ? specsData : specsData?.specialists || [];
      const branchSpecs = filterPartnerSpecialists(rawSpecs, salon);
      const hit = branchSpecs.find(
        (sp: any) => sp.name && sp.name.trim() === bookingPayload.staffName?.trim()
      );
      if (hit) partnerSpecialistId = hit.id;
    }

    const serviceSummary = bookingPayload.serviceNames.filter(Boolean).join(" + ") || "حجز خدمة";
    const mergedNotes = [
      `[حجز مباشر عبر منصة مراية 🪞 • رقم: ${bookingPayload.appointmentNo}]`,
      `الخدمات: ${serviceSummary} (${bookingPayload.totalPrice} ج.م)`,
      bookingPayload.notes ? `ملاحظات العميل: ${bookingPayload.notes}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(`${baseUrl}/api/bookings`, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: bookingPayload.customerName,
          customerPhone: bookingPayload.customerPhone,
          customerEmail: bookingPayload.customerEmail || null,
          branchId: salon.partnerBranchId,
          specialistId: partnerSpecialistId,
          serviceIds:
            matchedServices.length > 0
              ? matchedServices
              : [
                  {
                    id: "meraya-bridge",
                    nameAr: serviceSummary,
                    price: Number(bookingPayload.totalPrice || 0),
                    durationMinutes: 45,
                  },
                ],
          bookingDate: bookingPayload.date,
          timeSlot: bookingPayload.timeSlot,
          notes: mergedNotes,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        return {
          synced: true,
          partnerBookingId: json.booking?.id || undefined,
          partnerBookingNumber: json.booking?.bookingNumber || undefined,
        };
      }
      return { synced: false, error: json?.error || `HTTP ${res.status}` };
    } finally {
      clearTimeout(timer);
    }
  } catch (err: any) {
    return { synced: false, error: err?.message || "Bridge unreachable" };
  }
}

export async function syncPartnerSalonToDb(prisma: any, salon: PartnerSalonLike) {
  const snapshot = await fetchLivePartnerSnapshot(salon, 10000);
  if (!snapshot) {
    return { success: false, online: false, syncedServices: 0, syncedStaff: 0 };
  }

  // Update salon metadata from matched live branch
  const patchData: any = { lastSyncedAt: new Date() };
  if (snapshot.branch) {
    if (snapshot.branch.phone) patchData.phone = snapshot.branch.phone;
    if (snapshot.branch.whatsapp) patchData.whatsapp = snapshot.branch.whatsapp;
    if (snapshot.branch.address) patchData.address = snapshot.branch.address;
  }
  await prisma.salon.update({ where: { id: salon.id }, data: patchData });

  let syncedServices = 0;
  if (snapshot.services.length > 0) {
    // Replace non-referenced catalog cleanly or upsert by nameAr
    const existing = await prisma.service.findMany({ where: { salonId: salon.id } });
    const byName = new Map<string, any>(existing.map((e: any) => [String(e.nameAr || e.name).trim(), e]));

    for (let i = 0; i < snapshot.services.length; i++) {
      const sv = snapshot.services[i];
      const key = String(sv.nameAr || sv.name).trim();
      const found = byName.get(key);
      if (found) {
        await prisma.service.update({
          where: { id: found.id },
          data: {
            name: sv.name || key,
            nameAr: sv.nameAr || key,
            price: sv.price,
            duration: sv.duration || 30,
            description: sv.description || found.description,
            imageUrl: sv.imageUrl || found.imageUrl,
            sortOrder: i,
            isActive: true,
          },
        });
      } else {
        await prisma.service.create({
          data: {
            salonId: salon.id,
            name: sv.name || key,
            nameAr: sv.nameAr || key,
            description: sv.description || null,
            gender: salon.gender || "BOTH",
            price: sv.price,
            duration: sv.duration || 30,
            imageUrl: sv.imageUrl || null,
            sortOrder: i,
            isActive: true,
          },
        });
      }
      syncedServices++;
    }
  }

  let syncedStaff = 0;
  if (snapshot.specialists.length > 0) {
    const existingStaff = await prisma.staffMember.findMany({ where: { salonId: salon.id } });
    const byStaffName = new Map<string, any>(existingStaff.map((e: any) => [String(e.name).trim(), e]));

    for (let i = 0; i < snapshot.specialists.length; i++) {
      const sp = snapshot.specialists[i];
      const key = String(sp.name).trim();
      const found = byStaffName.get(key);
      if (found) {
        await prisma.staffMember.update({
          where: { id: found.id },
          data: {
            title: sp.title,
            avatarUrl: sp.avatarUrl || found.avatarUrl,
            rating: sp.rating || 4.9,
            sortOrder: i,
            isActive: true,
          },
        });
      } else {
        await prisma.staffMember.create({
          data: {
            salonId: salon.id,
            name: sp.name,
            nameAr: sp.name,
            title: sp.title,
            gender: salon.gender === "WOMENS" ? "FEMALE" : "MALE",
            avatarUrl: sp.avatarUrl || null,
            rating: sp.rating || 4.9,
            sortOrder: i,
            isActive: true,
          },
        });
      }
      syncedStaff++;
    }
  }

  return {
    success: true,
    online: true,
    syncedServices,
    syncedStaff,
    specialists: snapshot.specialists.length,
  };
}
