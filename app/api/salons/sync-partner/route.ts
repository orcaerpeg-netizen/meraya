import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncPartnerSalonToDb } from "@/lib/partner-sync";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { salonId, syncAll } = body;

    if (syncAll) {
      const linked = await (prisma as any).salon.findMany({
        where: { partnerAppUrl: { not: null } },
      });
      const results = [];
      for (const s of linked) {
        const res = await syncPartnerSalonToDb(prisma, s);
        results.push({ slug: s.slug, nameAr: s.nameAr, ...res });
      }
      return NextResponse.json({ success: true, count: results.length, results });
    }

    if (!salonId) {
      return NextResponse.json({ error: "salonId is required" }, { status: 400 });
    }

    const salon = await (prisma as any).salon.findUnique({ where: { id: salonId } });
    if (!salon) {
      return NextResponse.json({ error: "المركز غير موجود" }, { status: 404 });
    }
    if (!salon.partnerAppUrl) {
      return NextResponse.json({ error: "هذا المركز غير مربوط بتطبيق خارجي بعد" }, { status: 400 });
    }

    const result = await syncPartnerSalonToDb(prisma, salon);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
