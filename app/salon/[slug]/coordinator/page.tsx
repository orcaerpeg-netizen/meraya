"use client";
import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users, Plus, Clock, CheckCircle, X, KeyRound, LogOut,
  RefreshCw, Scissors, Sparkles, UserCheck, Send, Ban
} from "lucide-react";
import {
  canAccessRoleWorkspace,
  getDashboardPathForUser,
  getRoleLabelAr,
  normalizeRole,
} from "@/lib/role-routing";

export default function CoordinatorWorkspacePage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [salon, setSalon] = useState<any>(null);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Walk-in Modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newForm, setNewForm] = useState({
    customerName: "",
    customerPhone: "",
    serviceId: "",
    staffId: "",
    notes: "",
    startNow: true,
  });
  const [saving, setSaving] = useState(false);

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast((cur) => (cur === m ? "" : cur)), 3200);
  };

  useEffect(() => {
    const raw = localStorage.getItem("meraya_admin_user");
    if (!raw) {
      router.replace(`/salon/${slug}/staff`);
      return;
    }
    try {
      const user = JSON.parse(raw);
      const role = normalizeRole(user.role);
      const belongsHere = role === "OWNER" || user.salon?.slug === slug;
      if (!canAccessRoleWorkspace(user.role, "COORDINATOR") || !belongsHere) {
        router.replace(getDashboardPathForUser(user));
        return;
      }
      setCurrentUser(user);
    } catch {
      router.replace(`/salon/${slug}/staff`);
    }
  }, [slug, router]);

  const loadWorkspace = useCallback(async () => {
    if (!slug || !currentUser) return;
    setLoading(true);
    try {
      const sRes = await fetch(`/api/salons/${encodeURIComponent(slug)}`, { cache: "no-store" });
      const sData = await sRes.json();
      if (!sRes.ok || !sData.salon) {
        setLoading(false);
        return;
      }
      const s = sData.salon;
      setSalon(s);
      setServices(s.services || []);
      setStaffList(s.staff || []);

      const aRes = await fetch(`/api/appointments?salonId=${encodeURIComponent(s.id)}`, {
        cache: "no-store",
      });
      const aData = await aRes.json();
      setAppointments(aData.appointments || []);
    } catch {
      notify("تعذر تحديث البيانات");
    } finally {
      setLoading(false);
    }
  }, [slug, currentUser]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!salon || !newForm.customerName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salonId: salon.id,
          customerName: newForm.customerName,
          customerPhone: newForm.customerPhone,
          serviceId: newForm.serviceId || undefined,
          staffId: newForm.staffId || undefined,
          notes: newForm.notes,
          walkIn: true,
          startNow: Boolean(newForm.staffId && newForm.startNow),
          source: "COORDINATOR_DESK",
          callerRole: currentUser?.role,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowNewModal(false);
        setNewForm({
          customerName: "",
          customerPhone: "",
          serviceId: "",
          staffId: "",
          notes: "",
          startNow: true,
        });
        await loadWorkspace();
        notify("✅ تم تسجيل التذكرة وإضافتها لقائمة الانتظار / الكرسي");
      } else {
        alert(data.error || "تعذر إنشاء التذكرة");
      }
    } finally {
      setSaving(false);
    }
  };

  const assignAndStart = async (aptId: string, staffId: string) => {
    if (!staffId) {
      notify("اختر المتخصص أولاً للتوجيه");
      return;
    }
    const res = await fetch("/api/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: aptId,
        assignStaffId: staffId,
        status: "IN_PROGRESS",
      }),
    });
    const data = await res.json();
    if (data.success) {
      await loadWorkspace();
      notify("✅ تم توجيه العميل إلى المتخصص");
    }
  };

  const cancelTicket = async (aptId: string) => {
    if (!confirm("إلغاء هذا الحجز؟")) return;
    await fetch("/api/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: aptId, status: "CANCELLED" }),
    });
    await loadWorkspace();
    notify("تم إلغاء الحجز");
  };

  const waitingList = appointments.filter((a) => a.status === "PENDING" || a.status === "CONFIRMED");
  const inChairList = appointments.filter((a) => a.status === "IN_PROGRESS");
  const readyCashierList = appointments.filter((a) => a.status === "READY_FOR_CASHIER");
  const isLadies = salon?.gender === "WOMENS";

  if (!currentUser || loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center" dir="rtl">
        <div className="w-12 h-12 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900" dir="rtl">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-5 py-2.5 rounded-2xl text-xs font-black shadow-2xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
              {salon?.logoUrl ? (
                <img src={salon.logoUrl} alt="" className="w-full h-full object-cover" />
              ) : isLadies ? (
                <Sparkles size={22} className="text-rose-500" />
              ) : (
                <Scissors size={22} className="text-teal-700" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-black text-base sm:text-lg text-slate-900">
                  {salon?.nameAr || salon?.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-black">
                  شاشة المنسق والاستقبال
                </span>
              </div>
              <p className="text-xs text-slate-500 font-bold">
                مرحباً {currentUser.name} ({getRoleLabelAr(currentUser.role)})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus size={15} />
              <span>دخول عميل جديد (Walk-In)</span>
            </button>
            <button
              type="button"
              onClick={loadWorkspace}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="تحديث"
            >
              <RefreshCw size={16} />
            </button>
            <Link
              href={`/salon/${slug}/staff`}
              className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black inline-flex items-center gap-1"
            >
              <KeyRound size={14} />
              <span>تبديل الموظف</span>
            </Link>
            {(normalizeRole(currentUser.role) === "OWNER" ||
              normalizeRole(currentUser.role) === "SALON_ADMIN") && (
              <Link
                href="/admin"
                className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-black"
              >
                لوحة الإدارة
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem("meraya_admin_user");
                router.replace(`/salon/${slug}/staff`);
              }}
              className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut size={14} />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Live Counters */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200">
            <div className="text-xs font-bold text-slate-500">في انتظار التوجيه</div>
            <div className="text-2xl font-black text-amber-600 mt-1">{waitingList.length}</div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200">
            <div className="text-xs font-bold text-slate-500">على الكرسي الآن</div>
            <div className="text-2xl font-black text-sky-600 mt-1">{inChairList.length}</div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200">
            <div className="text-xs font-bold text-slate-500">في انتظار الكاشير</div>
            <div className="text-2xl font-black text-emerald-600 mt-1">{readyCashierList.length}</div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200">
            <div className="text-xs font-bold text-slate-500">المتخصصون المسجلون</div>
            <div className="text-2xl font-black text-slate-900 mt-1">{staffList.length}</div>
          </div>
        </div>

        {/* Specialists Chair Status Strip */}
        <section className="bg-white rounded-3xl p-5 border border-slate-200">
          <h2 className="text-sm font-black text-slate-900 mb-3 flex items-center gap-2">
            <UserCheck size={17} className="text-sky-600" />
            <span>حالة كراسي المتخصصين الآن</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {staffList.map((st) => {
              const busyWith = inChairList.find((a) =>
                a.items?.some((it: any) => it.staffId === st.id)
              );
              return (
                <div
                  key={st.id}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    busyWith ? "bg-sky-50 border-sky-200" : "bg-emerald-50/50 border-emerald-200"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {st.avatarUrl && (
                      <img src={st.avatarUrl} alt="" className="w-11 h-11 rounded-xl object-cover shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-black text-xs sm:text-sm text-slate-900 truncate">{st.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{st.title || "متخصص"}</div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 ${
                      busyWith ? "bg-sky-600 text-white" : "bg-emerald-600 text-white"
                    }`}
                  >
                    {busyWith ? `مع ${busyWith.customerName}` : "متاح"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3-Column Operational Board */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Column 1: Waiting & New Online Bookings */}
          <section className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <Clock size={16} className="text-amber-500" />
                <span>قائمة الانتظار والحجوزات ({waitingList.length})</span>
              </h2>
            </div>

            {waitingList.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400 font-bold">
                لا توجد طلبات في الانتظار حالياً
              </div>
            ) : (
              waitingList.map((apt) => (
                <WaitingTicketCard
                  key={apt.id}
                  apt={apt}
                  staffList={staffList}
                  onAssign={assignAndStart}
                  onCancel={cancelTicket}
                />
              ))
            )}
          </section>

          {/* Column 2: Active With Specialist */}
          <section className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
            <h2 className="font-black text-sm text-slate-900 flex items-center gap-2">
              <Users size={16} className="text-sky-600" />
              <span>داخل الجلسة / على الكرسي ({inChairList.length})</span>
            </h2>
            {inChairList.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400 font-bold">
                لا يوجد عملاء على الكراسي حالياً
              </div>
            ) : (
              inChairList.map((apt) => (
                <div key={apt.id} className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-sm text-slate-900">{apt.customerName}</span>
                    <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded-lg border border-sky-200 font-bold">
                      {apt.appointmentNo}
                    </span>
                  </div>
                  <div className="text-xs text-sky-900 font-bold">
                    المتخصص:{" "}
                    {apt.items?.[0]?.staff?.name || apt.items?.[0]?.staffName || "غير محدد"}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    الخدمات: {apt.items?.map((i: any) => i.serviceName).join(" + ") || "جلسة عامة"}
                  </div>
                  <div className="text-xs font-black text-slate-800">{apt.finalPrice || apt.totalPrice} ج.م</div>
                </div>
              ))
            )}
          </section>

          {/* Column 3: Sent to Cashier */}
          <section className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
            <h2 className="font-black text-sm text-slate-900 flex items-center gap-2">
              <CheckCircle size={16} className="text-emerald-600" />
              <span>محوّلة للكاشير للدفع ({readyCashierList.length})</span>
            </h2>
            {readyCashierList.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400 font-bold">
                لا توجد فواتير معلقة عند الكاشير
              </div>
            ) : (
              readyCashierList.map((apt) => (
                <div key={apt.id} className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-sm text-slate-900">{apt.customerName}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                      جاهز للدفع
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    {apt.items?.map((i: any) => i.serviceName).join(" + ")}
                  </div>
                  <div className="text-sm font-black text-emerald-700">
                    {apt.finalPrice || apt.totalPrice} ج.م
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      </main>

      {/* New Walk-In Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-900 text-base">تذكرة عميل جديد (Walk-In)</h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateWalkIn} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">اسم العميل *</label>
                <input
                  required
                  value={newForm.customerName}
                  onChange={(e) => setNewForm({ ...newForm, customerName: e.target.value })}
                  placeholder="مثال: أ. منى / أ. محمود"
                  className="inp"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">رقم الموبايل (اختياري)</label>
                <input
                  value={newForm.customerPhone}
                  onChange={(e) => setNewForm({ ...newForm, customerPhone: e.target.value })}
                  placeholder="010..."
                  className="inp"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">الخدمة المطلوبة</label>
                <select
                  value={newForm.serviceId}
                  onChange={(e) => setNewForm({ ...newForm, serviceId: e.target.value })}
                  className="inp"
                >
                  <option value="">— اختر الخدمة —</option>
                  {services.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.nameAr || srv.name} ({srv.discountPrice || srv.price} ج.م)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">توجيه إلى المتخصص</label>
                <select
                  value={newForm.staffId}
                  onChange={(e) => setNewForm({ ...newForm, staffId: e.target.value })}
                  className="inp"
                >
                  <option value="">قائمة الانتظار العامة (بدون تحديد كرسي)</option>
                  {staffList.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} — {st.title || "متخصص"}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ملاحظات</label>
                <input
                  value={newForm.notes}
                  onChange={(e) => setNewForm({ ...newForm, notes: e.target.value })}
                  placeholder="أي تفاصيل خاصة للجلسة..."
                  className="inp"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-black text-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? "جاري التسجيل..." : "تأكيد وإرسال التذكرة"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function WaitingTicketCard({
  apt,
  staffList,
  onAssign,
  onCancel,
}: {
  apt: any;
  staffList: any[];
  onAssign: (aptId: string, staffId: string) => void;
  onCancel: (aptId: string) => void;
}) {
  const initialStaff = apt.items?.[0]?.staffId || staffList[0]?.id || "";
  const [selectedStaff, setSelectedStaff] = useState(initialStaff);

  return (
    <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="font-black text-sm text-slate-900">{apt.customerName}</div>
          <div className="text-[11px] text-slate-500">
            {apt.date} • {apt.timeSlot} • {apt.customerPhone}
          </div>
        </div>
        <span className="font-mono text-[10px] bg-white px-2 py-0.5 rounded-lg border border-amber-200 font-bold">
          {apt.appointmentNo}
        </span>
      </div>
      <div className="text-xs font-bold text-slate-700">
        {apt.items?.map((i: any) => i.serviceName).join(" + ") || "استشارة / خدمة عامة"} —{" "}
        <span className="text-teal-700">{apt.finalPrice || apt.totalPrice} ج.م</span>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <select
          value={selectedStaff}
          onChange={(e) => setSelectedStaff(e.target.value)}
          className="flex-1 text-xs font-bold bg-white border border-amber-200 rounded-xl px-2.5 py-2"
        >
          <option value="">اختر المتخصص...</option>
          {staffList.map((st) => (
            <option key={st.id} value={st.id}>
              {st.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => onAssign(apt.id, selectedStaff)}
          className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <Send size={13} />
          <span>توجيه</span>
        </button>
        <button
          type="button"
          onClick={() => onCancel(apt.id)}
          className="p-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 cursor-pointer shrink-0"
          title="إلغاء"
        >
          <Ban size={13} />
        </button>
      </div>
    </div>
  );
}
