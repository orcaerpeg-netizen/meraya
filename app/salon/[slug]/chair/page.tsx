"use client";
import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Scissors, Sparkles, User, Play, CheckCircle, Plus,
  RefreshCw, KeyRound, LogOut, Clock
} from "lucide-react";
import {
  canAccessRoleWorkspace,
  getDashboardPathForUser,
  getRoleLabelAr,
  normalizeRole,
} from "@/lib/role-routing";

export default function SpecialistChairPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [salon, setSalon] = useState<any>(null);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>("");
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [extraServiceMap, setExtraServiceMap] = useState<Record<string, string>>({});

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
      if (!canAccessRoleWorkspace(user.role, "SPECIALIST") || !belongsHere) {
        router.replace(getDashboardPathForUser(user));
        return;
      }
      setCurrentUser(user);
      if (user.staffMemberId) {
        setSelectedStaffId(user.staffMemberId);
      }
    } catch {
      router.replace(`/salon/${slug}/staff`);
    }
  }, [slug, router]);

  const loadChair = useCallback(async () => {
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
      const sList = s.staff || [];
      setStaffList(sList);

      const effectiveStaffId =
        normalizeRole(currentUser.role) === "SPECIALIST"
          ? currentUser.staffMemberId || sList[0]?.id || ""
          : selectedStaffId || sList[0]?.id || "";

      if (effectiveStaffId && effectiveStaffId !== selectedStaffId) {
        setSelectedStaffId(effectiveStaffId);
      }

      const qs = effectiveStaffId
        ? `salonId=${encodeURIComponent(s.id)}&staffId=${encodeURIComponent(effectiveStaffId)}`
        : `salonId=${encodeURIComponent(s.id)}`;
      const aRes = await fetch(`/api/appointments?${qs}`, { cache: "no-store" });
      const aData = await aRes.json();
      setAppointments(aData.appointments || []);
    } catch {
      notify("تعذر تحديث قائمة الجلسات");
    } finally {
      setLoading(false);
    }
  }, [slug, currentUser, selectedStaffId]);

  useEffect(() => {
    loadChair();
  }, [loadChair]);

  const updateStatus = async (aptId: string, status: string) => {
    const res = await fetch("/api/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: aptId, status }),
    });
    const data = await res.json();
    if (data.success) {
      await loadChair();
      notify(
        status === "IN_PROGRESS"
          ? "✂️ تم بدء الجلسة"
          : "✅ تم إنهاء الجلسة وتحويلها للكاشير بنجاح"
      );
    }
  };

  const appendExtraService = async (aptId: string) => {
    const srvId = extraServiceMap[aptId];
    if (!srvId) return;
    const res = await fetch("/api/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: aptId, addServiceId: srvId }),
    });
    const data = await res.json();
    if (data.success) {
      setExtraServiceMap((prev) => ({ ...prev, [aptId]: "" }));
      await loadChair();
      notify("✅ تمت إضافة الخدمة للجلسة");
    }
  };

  const activeChair = staffList.find((st) => st.id === selectedStaffId);
  const myQueue = appointments.filter(
    (a) => a.status === "PENDING" || a.status === "CONFIRMED" || a.status === "IN_PROGRESS"
  );
  const completedCount = appointments.filter(
    (a) => a.status === "READY_FOR_CASHIER" || a.status === "DONE"
  ).length;
  const isLadies = salon?.gender === "WOMENS";
  const isSupervisor =
    currentUser &&
    (normalizeRole(currentUser.role) === "OWNER" || normalizeRole(currentUser.role) === "SALON_ADMIN");

  if (!currentUser || loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center" dir="rtl">
        <div className="w-12 h-12 border-4 border-rose-300 border-t-rose-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white" dir="rtl">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-amber-400 text-slate-950 px-5 py-2.5 rounded-2xl text-xs font-black shadow-2xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="bg-slate-900 border-b border-white/10 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-rose-400/60 bg-slate-800 flex items-center justify-center shrink-0">
              {currentUser.avatarUrl ? (
                <img src={currentUser.avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : isLadies ? (
                <Sparkles size={22} className="text-rose-400" />
              ) : (
                <Scissors size={22} className="text-teal-400" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-black text-base sm:text-lg text-white">
                  {activeChair?.name || currentUser.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-black">
                  شاشة المتخصص (الكرسي)
                </span>
              </div>
              <p className="text-xs text-slate-400 font-bold">
                {salon?.nameAr || salon?.name} • {getRoleLabelAr(currentUser.role)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSupervisor && staffList.length > 0 && (
              <select
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="bg-slate-800 border border-white/15 rounded-xl px-3 py-2 text-xs font-bold text-white"
              >
                {staffList.map((st) => (
                  <option key={st.id} value={st.id}>
                    معاينة: {st.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={loadChair}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="تحديث"
            >
              <RefreshCw size={16} />
            </button>
            <Link
              href={`/salon/${slug}/staff`}
              className="px-3 py-2 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-200 text-xs font-black inline-flex items-center gap-1"
            >
              <KeyRound size={14} />
              <span>تبديل الموظف</span>
            </Link>
            {isSupervisor && (
              <Link
                href="/admin"
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-black"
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
              className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut size={14} />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* Specialist Private Metrics Only */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-5">
            <div className="text-xs font-bold text-slate-400">عملاء في قائمة كرسيّي</div>
            <div className="text-3xl font-black text-amber-400 mt-1">{myQueue.length}</div>
          </div>
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-5">
            <div className="text-xs font-bold text-slate-400">جلسات منجزة ومحوّلة للكاشير</div>
            <div className="text-3xl font-black text-emerald-400 mt-1">{completedCount}</div>
          </div>
        </div>

        {/* Active Queue */}
        <section className="space-y-4">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Clock size={18} className="text-amber-400" />
            <span>الجلسات المحوّلة لي ({myQueue.length})</span>
          </h2>

          {myQueue.length === 0 ? (
            <div className="bg-slate-900 border border-white/10 rounded-3xl p-12 text-center space-y-2">
              <User size={40} className="text-slate-600 mx-auto" />
              <div className="text-sm font-black text-slate-300">لا توجد جلسات على كرسيّك حالياً</div>
              <p className="text-xs text-slate-500">
                سيظهر أي عميل هنا فور توجيهه إليك من المنسق
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myQueue.map((apt) => (
                <div
                  key={apt.id}
                  className={`rounded-3xl p-5 border-2 space-y-4 ${
                    apt.status === "IN_PROGRESS"
                      ? "bg-slate-900 border-amber-400/60"
                      : "bg-slate-900/70 border-white/10"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-lg font-black text-white">{apt.customerName}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        تذكرة {apt.appointmentNo} • {apt.timeSlot}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-black ${
                        apt.status === "IN_PROGRESS"
                          ? "bg-amber-400 text-slate-950"
                          : "bg-sky-500/20 text-sky-300 border border-sky-400/40"
                      }`}
                    >
                      {apt.status === "IN_PROGRESS" ? "جاري التنفيذ" : "بانتظار البدء"}
                    </span>
                  </div>

                  {/* Services */}
                  <div className="bg-slate-950/60 rounded-2xl p-3 space-y-1.5 border border-white/5">
                    <div className="text-[11px] font-bold text-slate-400">الخدمات المطلوبة:</div>
                    {apt.items?.map((item: any) => (
                      <div key={item.id} className="flex items-center justify-between text-xs font-bold">
                        <span>• {item.serviceName}</span>
                        <span className="text-amber-300">{item.price} ج.م</span>
                      </div>
                    ))}
                    {apt.notes && (
                      <div className="text-[11px] text-rose-300 pt-1 border-t border-white/5">
                        ملاحظة: {apt.notes}
                      </div>
                    )}
                  </div>

                  {/* Add Extra Service While In Chair */}
                  {services.length > 0 && (
                    <div className="flex items-center gap-2">
                      <select
                        value={extraServiceMap[apt.id] || ""}
                        onChange={(e) =>
                          setExtraServiceMap((p) => ({ ...p, [apt.id]: e.target.value }))
                        }
                        className="flex-1 bg-slate-800 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        <option value="">+ إضافة خدمة إضافية للجلسة...</option>
                        {services.map((srv) => (
                          <option key={srv.id} value={srv.id}>
                            {srv.nameAr || srv.name} ({srv.discountPrice || srv.price} ج.م)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => appendExtraService(apt.id)}
                        disabled={!extraServiceMap[apt.id]}
                        className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-black disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                      >
                        <Plus size={14} />
                        <span>إضافة</span>
                      </button>
                    </div>
                  )}

                  {/* Chair Action Buttons */}
                  <div className="flex items-center gap-2 pt-1">
                    {apt.status !== "IN_PROGRESS" && (
                      <button
                        type="button"
                        onClick={() => updateStatus(apt.id, "IN_PROGRESS")}
                        className="flex-1 py-3 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play size={15} />
                        <span>بدء الجلسة</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateStatus(apt.id, "READY_FOR_CASHIER")}
                      className="flex-1 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle size={15} />
                      <span>إنهاء الجلسة وتحويل للكاشير</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
