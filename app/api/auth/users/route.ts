import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildTempAvatar } from "@/lib/avatars";
import { normalizeRole, getRoleLabelAr } from "@/lib/role-routing";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const salonId = req.nextUrl.searchParams.get("salonId");
    const where: any = {};
    if (salonId) where.salonId = salonId;

    const users = await (prisma as any).user.findMany({
      where,
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        username: true,
        name: true,
        title: true,
        role: true,
        salonId: true,
        staffMemberId: true,
        avatarUrl: true,
        isActive: true,
        createdAt: true,
        salon: { select: { id: true, name: true, nameAr: true, slug: true } },
      },
    });
    return NextResponse.json({ users });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      username,
      password,
      pinCode,
      name,
      title,
      role,
      salonId,
      staffMemberId,
      avatarUrl,
      callerRole,
      callerSalonId,
    } = body;

    const normCaller = normalizeRole(callerRole);
    const canManage =
      normCaller === "OWNER" ||
      (normCaller === "SALON_ADMIN" && callerSalonId && salonId === callerSalonId);

    if (!canManage) {
      return NextResponse.json({ error: "غير مصرح بإضافة حسابات لهذا المركز" }, { status: 403 });
    }

    const reqRole = normalizeRole(role || "SPECIALIST");
    const safeRole = normCaller === "OWNER" ? reqRole : reqRole === "OWNER" ? "SPECIALIST" : reqRole;

    let linkedStaffId: string | null = staffMemberId || null;
    if (safeRole === "SPECIALIST" && salonId && !linkedStaffId) {
      const salon = await (prisma as any).salon.findUnique({ where: { id: salonId } });
      const createdStaff = await (prisma as any).staffMember.create({
        data: {
          salonId,
          name: String(name).trim(),
          title: title || "أخصائي / متخصص",
          gender: salon?.gender === "WOMENS" ? "FEMALE" : "MALE",
          avatarUrl: avatarUrl || buildTempAvatar(name || "S", Math.floor(Math.random() * 6)),
          rating: 4.9,
          isActive: true,
        },
      });
      linkedStaffId = createdStaff.id;
    }

    const user = await (prisma as any).user.create({
      data: {
        username: String(username).trim(),
        password: password || "123456789",
        pinCode: pinCode || "333333",
        name: String(name).trim(),
        title: title || getRoleLabelAr(safeRole),
        role: safeRole,
        salonId: salonId || null,
        staffMemberId: linkedStaffId,
        avatarUrl: avatarUrl || buildTempAvatar(name || "U", Math.floor(Math.random() * 6)),
        isActive: true,
      },
    });
    return NextResponse.json({ success: true, user });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      id,
      isActive,
      password,
      pinCode,
      name,
      title,
      role,
      staffMemberId,
      avatarUrl,
      callerRole,
      callerId,
      callerSalonId,
    } = body;

    const target = await (prisma as any).user.findUnique({ where: { id } });
    if (!target) return NextResponse.json({ error: "الحساب غير موجود" }, { status: 404 });

    const normCaller = normalizeRole(callerRole);
    const isOwner = normCaller === "OWNER";
    const isSalonAdmin =
      normCaller === "SALON_ADMIN" && callerSalonId && target.salonId === callerSalonId && target.role !== "OWNER";
    const isSelf = callerId === id;

    if (!isOwner && !isSalonAdmin && !isSelf) {
      return NextResponse.json({ error: "غير مصرح بتعديل هذا الحساب" }, { status: 403 });
    }

    const data: any = {};
    if (isActive !== undefined && (isOwner || isSalonAdmin)) data.isActive = isActive;
    if (password && password.trim()) data.password = password.trim();
    if (pinCode && pinCode.trim()) data.pinCode = pinCode.trim();
    if (name && name.trim()) data.name = name.trim();
    if (title !== undefined) data.title = title;
    if (avatarUrl !== undefined) data.avatarUrl = avatarUrl;
    if (staffMemberId !== undefined && (isOwner || isSalonAdmin)) {
      data.staffMemberId = staffMemberId || null;
    }
    if (role && (isOwner || (isSalonAdmin && normalizeRole(role) !== "OWNER"))) {
      data.role = normalizeRole(role);
    }

    const user = await (prisma as any).user.update({
      where: { id },
      data,
      select: {
        id: true,
        username: true,
        name: true,
        title: true,
        role: true,
        salonId: true,
        staffMemberId: true,
        avatarUrl: true,
        isActive: true,
      },
    });
    return NextResponse.json({ success: true, user });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { id, callerRole, callerSalonId } = await req.json();
    const target = await (prisma as any).user.findUnique({ where: { id } });
    if (!target) return NextResponse.json({ error: "غير موجود" }, { status: 404 });
    if (target.role === "OWNER") return NextResponse.json({ error: "لا يمكن حذف المايسترو" }, { status: 403 });

    const normCaller = normalizeRole(callerRole);
    const allowed =
      normCaller === "OWNER" ||
      (normCaller === "SALON_ADMIN" && callerSalonId && target.salonId === callerSalonId);

    if (!allowed) return NextResponse.json({ error: "غير مصرح" }, { status: 403 });

    await (prisma as any).user.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
