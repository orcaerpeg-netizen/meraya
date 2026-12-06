import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildTempAvatar } from "@/lib/avatars";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const gender = searchParams.get("gender"); // MENS, WOMENS, or null for all
    const city = searchParams.get("city");
    const q = searchParams.get("q");
    const limit = parseInt(searchParams.get("limit") || "120", 10);
    const featured = searchParams.get("featured");
    const includeInactive = searchParams.get("includeInactive") === "1";

    const where: any = {};
    if (!includeInactive) where.isActive = true;
    if (gender && gender !== "ALL") where.gender = { in: [gender, "BOTH"] };
    if (city && city !== "ALL") where.city = { contains: city, mode: "insensitive" };
    if (featured === "1") where.isFeatured = true;
    if (q && q.trim()) {
      const term = q.trim();
      where.OR = [
        { name: { contains: term, mode: "insensitive" } },
        { nameAr: { contains: term, mode: "insensitive" } },
        { address: { contains: term, mode: "insensitive" } },
        { city: { contains: term, mode: "insensitive" } },
        { subCategory: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
      ];
    }

    const salons = await (prisma as any).salon.findMany({
      where,
      orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { rating: "desc" }],
      take: limit,
      include: {
        services: { where: { isActive: true }, take: 6, orderBy: { sortOrder: "asc" } },
        _count: { select: { appointments: true, staff: true, services: true, users: true } },
      },
    });
    return NextResponse.json({ salons });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id: _ignore, services: _svcs, _count: _cnt, users: _u, ...data } = body;

    if (!data.slug && (data.name || data.nameAr)) {
      const base = (data.name || data.nameAr || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      data.slug = base || `salon-${Date.now().toString().slice(-5)}`;
    }

    const salon = await (prisma as any).salon.create({ data });

    // Auto-create unified admin + kiosk staff accounts for the newly added salon
    const display = salon.nameAr || salon.name;
    const isLadies = salon.gender === "WOMENS";
    const defaults = [
      {
        username: salon.slug,
        password: "123456789",
        pinCode: "157230",
        name: `مدير ${display}`,
        title: "أدمن المركز",
        role: "SALON_ADMIN",
        avatarUrl: buildTempAvatar(display, 0),
        salonId: salon.id,
        isActive: true,
      },
      {
        username: `${salon.slug}-rec`,
        password: "123456789",
        pinCode: "111111",
        name: isLadies ? "الاستقبال والكاشير" : "الاستقبال",
        title: "كاشير واستقبال",
        role: "RECEPTIONIST",
        avatarUrl: buildTempAvatar("ر", 1),
        salonId: salon.id,
        isActive: true,
      },
    ];
    for (const acc of defaults) {
      await (prisma as any).user.upsert({
        where: { username: acc.username },
        update: {},
        create: acc,
      });
    }

    return NextResponse.json({ success: true, salon });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, services: _svcs, _count: _cnt, users: _u, createdAt: _c, updatedAt: _uAt, ...data } = body;
    const salon = await (prisma as any).salon.update({ where: { id }, data });
    return NextResponse.json({ success: true, salon });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { id } = await req.json();
    await (prisma as any).salon.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
