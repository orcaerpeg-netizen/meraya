import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * GET /api/salon-kiosk?slug=...
 * Returns public safe staff cards (avatars, names, titles) for a salon's Quick PIN login screen.
 */
export async function GET(req: NextRequest) {
  try {
    const slug = req.nextUrl.searchParams.get("slug");
    if (!slug) {
      return NextResponse.json({ error: "معرف المركز مطلوب" }, { status: 400 });
    }

    const salon = await (prisma as any).salon.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        nameAr: true,
        slug: true,
        gender: true,
        city: true,
        subCategory: true,
        logoUrl: true,
        isActive: true,
        users: {
          where: { isActive: true },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            username: true,
            name: true,
            title: true,
            role: true,
            staffMemberId: true,
            avatarUrl: true,
          },
        },
      },
    });

    if (!salon) {
      return NextResponse.json({ error: "المركز غير موجود" }, { status: 404 });
    }

    if (!salon.isActive) {
      return NextResponse.json(
        {
          inactive: true,
          salon: { id: salon.id, name: salon.name, nameAr: salon.nameAr, slug: salon.slug },
          error: "هذا المركز معطّل مؤقتاً من الإدارة الرئيسية — تواصل مع المايسترو (01018671000)",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ success: true, salon, accounts: salon.users });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/salon-kiosk
 * Supports:
 * 1) action="UNLOCK_KIOSK": Salon Admin or Maestro unlocks the kiosk on this browser with username+password+pinCode.
 * 2) default (PIN login): Staff clicks their avatar card and logs in with pinCode only.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, slug, userId, username, password, pinCode } = body;

    if (!slug) {
      return NextResponse.json({ error: "معرف المركز مطلوب" }, { status: 400 });
    }

    const salon = await (prisma as any).salon.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        nameAr: true,
        slug: true,
        gender: true,
        isActive: true,
        logoUrl: true,
        city: true,
      },
    });

    if (!salon) {
      return NextResponse.json({ error: "المركز غير موجود" }, { status: 404 });
    }
    if (!salon.isActive) {
      return NextResponse.json(
        { error: "هذا المركز معطّل حالياً من المايسترو — تواصل مع الإدارة (01018671000)" },
        { status: 403 }
      );
    }

    if (action === "UNLOCK_KIOSK") {
      if (!username || !password || !pinCode) {
        return NextResponse.json({ error: "أدخل بيانات الأدمن كاملة لفتح شاشة الطاقم" }, { status: 400 });
      }
      const adminUser = await (prisma as any).user.findUnique({ where: { username: String(username).trim() } });
      if (!adminUser || !adminUser.isActive) {
        return NextResponse.json({ error: "حساب غير موجود أو موقوف" }, { status: 401 });
      }
      const isAllowed = adminUser.role === "OWNER" || (adminUser.salonId === salon.id && adminUser.role === "SALON_ADMIN");
      if (!isAllowed) {
        return NextResponse.json({ error: "فقط أدمن هذا المركز أو المايسترو يمكنه فتح شاشة الطاقم" }, { status: 403 });
      }
      if (adminUser.password !== password || adminUser.pinCode !== pinCode) {
        return NextResponse.json({ error: "كلمة المرور أو كود الأمان غير صحيح" }, { status: 401 });
      }
      return NextResponse.json({ success: true, unlocked: true, salonId: salon.id });
    }

    // Staff PIN-only login via Avatar selection
    if (!userId || !pinCode) {
      return NextResponse.json({ error: "اختر العضو وأدخل كود الأمان (PIN)" }, { status: 400 });
    }

    const staffUser = await (prisma as any).user.findUnique({ where: { id: userId } });
    if (!staffUser || staffUser.salonId !== salon.id) {
      return NextResponse.json({ error: "الموظف غير مسجل في هذا المركز" }, { status: 404 });
    }
    if (!staffUser.isActive) {
      return NextResponse.json({ error: "تم إيقاف هذا الحساب من أدمن المركز" }, { status: 403 });
    }
    if (staffUser.pinCode !== String(pinCode).trim()) {
      return NextResponse.json({ error: "كود الـ PIN غير صحيح" }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: staffUser.id,
        username: staffUser.username,
        name: staffUser.name,
        title: staffUser.title,
        role: staffUser.role,
        salonId: salon.id,
        staffMemberId: staffUser.staffMemberId || null,
        avatarUrl: staffUser.avatarUrl,
        salon,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
