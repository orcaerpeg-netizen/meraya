import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeRole } from "@/lib/role-routing";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const callerRoleHeader = req.headers.get("x-meraya-role");
  if (callerRoleHeader) {
    const r = normalizeRole(callerRoleHeader);
    if (r === "COORDINATOR" || r === "SPECIALIST") {
      return NextResponse.json(
        { error: "هذه الشاشة غير مصرح بها للمنسق أو المتخصص" },
        { status: 403 }
      );
    }
  }

  const { searchParams } = req.nextUrl;
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const salonId = searchParams.get("salonId");

  const where: any = {};
  if (salonId) where.salonId = salonId;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(from);
    if (to) where.createdAt.lte = new Date(to + "T23:59:59");
  }

  const txs = await (prisma as any).treasuryTransaction.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const totalIn = txs.filter((t: any) => t.type === "IN").reduce((s: number, t: any) => s + t.amount, 0);
  const totalOut = txs.filter((t: any) => t.type === "OUT").reduce((s: number, t: any) => s + t.amount, 0);
  return NextResponse.json({ transactions: txs, totalIn, totalOut, balance: totalIn - totalOut });
}

export async function POST(req: NextRequest) {
  const callerRoleHeader = req.headers.get("x-meraya-role");
  if (callerRoleHeader) {
    const r = normalizeRole(callerRoleHeader);
    if (r !== "OWNER" && r !== "SALON_ADMIN" && r !== "CASHIER") {
      return NextResponse.json({ error: "غير مصرح بتسجيل حركات الخزينة" }, { status: 403 });
    }
  }
  const body = await req.json();
  const tx = await (prisma as any).treasuryTransaction.create({ data: body });
  return NextResponse.json({ success: true, transaction: tx });
}
