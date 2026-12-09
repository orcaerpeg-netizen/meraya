import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchLivePartnerSnapshot } from "@/lib/partner-sync";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const salon = await (prisma as any).salon.findUnique({
      where: { slug },
      include: {
        services: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { price: "asc" }] },
        staff: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        gallery: { orderBy: { sortOrder: "asc" } },
        reviews: { where: { isApproved: true }, orderBy: { createdAt: "desc" }, take: 20 },
      },
    });
    if (!salon) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!salon.isActive) {
      return NextResponse.json(
        { inactive: true, error: "هذا المركز غير مفعل حالياً" },
        { status: 403 }
      );
    }

    // Live enrich from connected real Orca salon app when available (3.2s safe timeout)
    const liveSnapshot = salon.partnerAppUrl
      ? await fetchLivePartnerSnapshot(salon)
      : null;

    if (liveSnapshot && liveSnapshot.online) {
      // Merge live staff status (AVAILABLE / WITH_CLIENT / BREAK) and chair numbers
      const liveByName = new Map<string, any>(
        liveSnapshot.specialists.map((sp: any) => [String(sp.name).trim(), sp])
      );
      const mergedStaff =
        salon.staff.length > 0
          ? salon.staff.map((st: any) => {
              const liveMatch = liveByName.get(String(st.name).trim());
              return liveMatch
                ? {
                    ...st,
                    avatarUrl: liveMatch.avatarUrl || st.avatarUrl,
                    status: liveMatch.status,
                    chairNumber: liveMatch.chairNumber,
                  }
                : st;
            })
          : liveSnapshot.specialists;

      return NextResponse.json({
        salon: {
          ...salon,
          staff: mergedStaff,
          liveConnected: true,
          liveSpecialistsCount: liveSnapshot.specialists.length,
          liveAvailableCount: liveSnapshot.specialists.filter((s: any) => s.status === "AVAILABLE").length,
        },
      });
    }

    return NextResponse.json({ salon: { ...salon, liveConnected: false } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
