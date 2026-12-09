import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forwardBookingToPartner } from "@/lib/partner-sync";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const salonId = searchParams.get("salonId");
    const status = searchParams.get("status");
    const staffId = searchParams.get("staffId");

    const where: any = {};
    if (salonId) where.salonId = salonId;
    if (status) {
      const list = status.split(",").map((s) => s.trim()).filter(Boolean);
      if (list.length === 1) where.status = list[0];
      else if (list.length > 1) where.status = { in: list };
    }
    if (staffId) {
      where.items = { some: { staffId } };
    }

    const appointments = await (prisma as any).appointment.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: 150,
      include: {
        salon: { select: { id: true, name: true, nameAr: true, slug: true, logoUrl: true } },
        items: { include: { service: true, staff: true } },
      },
    });
    return NextResponse.json({ appointments });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      salonId,
      serviceId,
      serviceIds,
      staffId,
      customerName,
      customerPhone,
      customerEmail,
      customerGender,
      date,
      timeSlot,
      notes,
      source,
      walkIn,
      startNow,
      callerRole,
      otpEmail,
      otpCode,
    } = body;

    if (!salonId || !customerName) {
      return NextResponse.json({ error: "البيانات الأساسية ناقصة" }, { status: 400 });
    }

    const isStaffCreated =
      Boolean(walkIn) &&
      ["OWNER", "SALON_ADMIN", "COORDINATOR", "CASHIER"].includes(
        String(callerRole || "").toUpperCase()
      );

    if (!isStaffCreated) {
      const otpRecord = await (prisma as any).otpToken.findFirst({
        where: {
          email: otpEmail,
          otp: otpCode,
          purpose: "BOOKING_CONFIRM",
          used: false,
          expiresAt: { gte: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });
      if (!otpRecord) {
        return NextResponse.json({ error: "كود التحقق غلط أو منتهي الصلاحية" }, { status: 401 });
      }
      await (prisma as any).otpToken.update({ where: { id: otpRecord.id }, data: { used: true } });
    }

    const requestedServiceIds: string[] = Array.isArray(serviceIds) && serviceIds.length > 0
      ? serviceIds
      : serviceId
        ? [serviceId]
        : [];

    const services = requestedServiceIds.length > 0
      ? await (prisma as any).service.findMany({ where: { id: { in: requestedServiceIds } } })
      : [];

    const staffMember = staffId
      ? await (prisma as any).staffMember.findUnique({ where: { id: staffId } })
      : null;

    const totalPrice = services.reduce(
      (sum: number, s: any) => sum + Number(s.discountPrice || s.price || 0),
      0
    );

    const now = new Date();
    const fallbackDate = now.toISOString().split("T")[0];
    const fallbackTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const appointmentNo = `${isStaffCreated ? "TKT" : "APT"}-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 90)}`;

    const safePhone = (customerPhone && String(customerPhone).trim()) || `WALKIN-${Date.now().toString().slice(-6)}`;
    let customer = await (prisma as any).customer.findUnique({ where: { phone: safePhone } });
    if (!customer) {
      customer = await (prisma as any).customer.create({
        data: {
          name: String(customerName).trim(),
          phone: safePhone,
          email: customerEmail || null,
          gender: customerGender || null,
        },
      });
    }

    const initialStatus = isStaffCreated
      ? startNow || staffId
        ? "IN_PROGRESS"
        : "CONFIRMED"
      : "PENDING";

    const appointment = await (prisma as any).appointment.create({
      data: {
        appointmentNo,
        salonId,
        customerId: customer.id,
        customerName: String(customerName).trim(),
        customerPhone: safePhone,
        customerGender: customerGender || null,
        date: date || fallbackDate,
        timeSlot: timeSlot || fallbackTime,
        status: initialStatus,
        totalPrice,
        finalPrice: totalPrice,
        notes: notes || null,
        source: source || (isStaffCreated ? "WALK_IN" : "WEBSITE"),
        items: services.length > 0
          ? {
              create: services.map((srv: any) => ({
                serviceId: srv.id,
                staffId: staffId || null,
                serviceName: srv.nameAr || srv.name,
                staffName: staffMember ? staffMember.name : null,
                price: srv.discountPrice || srv.price,
                duration: srv.duration || 45,
              })),
            }
          : undefined,
      },
      include: {
        salon: true,
        items: { include: { service: true, staff: true } },
      },
    });

    // Live Booking Bridge: forward customer bookings directly into the real connected salon platform
    let partnerSync: { synced: boolean; partnerBookingNumber?: string; partnerBookingId?: string } = { synced: false };
    if (!isStaffCreated && appointment.salon?.partnerAppUrl && appointment.salon?.partnerBranchId) {
      partnerSync = await forwardBookingToPartner(appointment.salon, {
        appointmentNo: appointment.appointmentNo,
        customerName: String(customerName).trim(),
        customerPhone: safePhone,
        customerEmail: customerEmail || null,
        date: appointment.date,
        timeSlot: appointment.timeSlot,
        notes: notes || null,
        serviceNames: services.map((srv: any) => srv.nameAr || srv.name),
        totalPrice,
        staffName: staffMember?.name || null,
      });

      if (partnerSync.synced) {
        await (prisma as any).appointment.update({
          where: { id: appointment.id },
          data: {
            partnerSynced: true,
            partnerBookingId: partnerSync.partnerBookingNumber || partnerSync.partnerBookingId || null,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      appointment: {
        ...appointment,
        partnerSynced: partnerSync.synced,
        partnerBookingNumber: partnerSync.partnerBookingNumber || null,
      },
      partnerSync,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      id,
      assignStaffId,
      addServiceId,
      settledBy,
      ...rest
    } = body;

    if (!id) {
      return NextResponse.json({ error: "رقم التذكرة مطلوب" }, { status: 400 });
    }

    const existing = await (prisma as any).appointment.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "التذكرة أو الحجز غير موجود" }, { status: 404 });
    }

    // 1. Re-assign or assign specialist chair on items
    if (assignStaffId !== undefined) {
      const staffMember = assignStaffId
        ? await (prisma as any).staffMember.findUnique({ where: { id: assignStaffId } })
        : null;
      await (prisma as any).appointmentItem.updateMany({
        where: { appointmentId: id },
        data: {
          staffId: assignStaffId || null,
          staffName: staffMember ? staffMember.name : null,
        },
      });
    }

    // 2. Append an extra service during live session (Coordinator / Specialist / Cashier)
    if (addServiceId) {
      const srv = await (prisma as any).service.findUnique({ where: { id: addServiceId } });
      if (srv) {
        const firstStaffId = assignStaffId || existing.items?.[0]?.staffId || null;
        const firstStaffName = existing.items?.[0]?.staffName || null;
        const unitPrice = Number(srv.discountPrice || srv.price || 0);
        await (prisma as any).appointmentItem.create({
          data: {
            appointmentId: id,
            serviceId: srv.id,
            staffId: firstStaffId,
            serviceName: srv.nameAr || srv.name,
            staffName: firstStaffName,
            price: unitPrice,
            duration: srv.duration || 30,
          },
        });
        const newTotal = Number(existing.totalPrice || 0) + unitPrice;
        const currentDiscount = Number(rest.discount !== undefined ? rest.discount : existing.discount || 0);
        rest.totalPrice = newTotal;
        if (rest.finalPrice === undefined) {
          rest.finalPrice = Math.max(0, newTotal - currentDiscount);
        }
      }
    }

    // Recalculate finalPrice if discount passed explicitly without finalPrice
    if (rest.discount !== undefined && rest.finalPrice === undefined) {
      const baseTotal = Number(rest.totalPrice !== undefined ? rest.totalPrice : existing.totalPrice || 0);
      rest.finalPrice = Math.max(0, baseTotal - Number(rest.discount || 0));
    }

    const updated = await (prisma as any).appointment.update({
      where: { id },
      data: rest,
      include: {
        salon: { select: { id: true, name: true, nameAr: true, slug: true, logoUrl: true } },
        items: { include: { service: true, staff: true } },
      },
    });

    // 3. Auto-create salon-isolated treasury transaction when DONE & PAID (duplicate-safe)
    if (updated.status === "DONE" && updated.paymentStatus === "PAID") {
      const existingTx = await (prisma as any).treasuryTransaction.findFirst({
        where: { reference: updated.id },
      });
      if (!existingTx) {
        await (prisma as any).treasuryTransaction.create({
          data: {
            salonId: updated.salonId,
            type: "IN",
            category: "APPOINTMENT",
            amount: updated.finalPrice || updated.totalPrice,
            description: `سداد فاتورة ${updated.appointmentNo} — ${updated.customerName}`,
            reference: updated.id,
            paymentMethod: updated.paymentMethod || "CASH",
            createdBy: settledBy || "cashier",
          },
        });
        await (prisma as any).customer.updateMany({
          where: { phone: updated.customerPhone },
          data: {
            totalVisits: { increment: 1 },
            totalSpent: { increment: updated.finalPrice || updated.totalPrice },
          },
        });
      }
    }

    return NextResponse.json({ success: true, appointment: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
