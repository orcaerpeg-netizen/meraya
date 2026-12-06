import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { username, password, pinCode } = body;

    if (!username || !password || !pinCode) {
      return NextResponse.json({ error: "بيانات ناقصة" }, { status: 400 });
    }

    const cleanUser = String(username).trim();
    const user = await (prisma as any).user.findUnique({
      where: { username: cleanUser },
      include: {
        salon: {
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
        },
      },
    });

    if (!user) return NextResponse.json({ error: "بيانات الدخول غلط" }, { status: 401 });
    if (!user.isActive) return NextResponse.json({ error: "الحساب موقوف، تواصل مع المالك" }, { status: 403 });
    if (user.salon && !user.salon.isActive) {
      return NextResponse.json(
        { error: "هذا المركز معطّل مؤقتاً من الإدارة الرئيسية — تواصل مع المايسترو (01018671000)" },
        { status: 403 }
      );
    }
    if (user.password !== password) return NextResponse.json({ error: "كلمة المرور غلط" }, { status: 401 });
    if (user.pinCode !== pinCode) return NextResponse.json({ error: "كود الأمان غلط" }, { status: 401 });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        title: user.title,
        role: user.role,
        salonId: user.salonId,
        staffMemberId: user.staffMemberId || null,
        avatarUrl: user.avatarUrl,
        salon: user.salon || null,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
