"use client";
import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  DollarSign, Receipt, Printer, CheckCircle, Plus, RefreshCw,
  KeyRound, LogOut, Scissors, Sparkles, X, CreditCard, Wallet
} from "lucide-react";
import {
  canAccessRoleWorkspace,
  getDashboardPathForUser,
  getRoleLabelAr,
  normalizeRole,
} from "@/lib/role-routing";

export default function CashierPosPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [salon, setSalon] = useState<any>(null);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [treasury, setTreasury] = useState<any>({ totalIn: 0, totalOut: 0, balance: 0, transactions: [] });
  const [selectedApt, setSelectedApt] = useState<any>(null);
  const [discount, setDiscount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [extraServiceId, setExtraServiceId] = useState("");
  const [receiptApt, setReceiptApt] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [settling, setSettling] = useState(false);
  const [toast, setToast] = useState("");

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
      if (!canAccessRoleWorkspace(user.role, "CASHIER") || !belongsHere) {
        router.replace(getDashboardPathForUser(user));
        return;
      }
      setCurrentUser(user);
    } catch {
      router.replace(`/salon/${slug}/staff`);
    }
  }, [slug, router]);

  const loadPos = useCallback(async () => {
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

      const [aRes, tRes] = await Promise.all([
        fetch(`/api/appointments?salonId=${encodeURIComponent(s.id)}`, { cache: "no-store" }),
        fetch(`/api/treasury?salonId=${encodeURIComponent(s.id)}`, {
          headers: { "x-meraya-role": currentUser.role || "CASHIER" },
          cache: "no-store",
        }),
      ]);
      const [aData, tData] = await Promise.all([aRes.json(), tRes.json()]);
      setAppointments(aData.appointments || []);
      if (tRes.ok) setTreasury(tData);
    } catch {
      notify("تعذر تحديث الكاشير");
    } finally {
      setLoading(false);
    }
  }, [slug, currentUser]);

  useEffect(() => {
    loadPos();
  }, [loadPos]);

  const handleSelectTicket = (apt: any) => {
    setSelectedApt(apt);
    setDiscount(String(apt.discount || 0));
    setPaymentMethod(apt.paymentMethod || "CASH");
  };

  const handleAddExtraService = async () => {
    if (!selectedApt || !extraServiceId) return;
    const res = await fetch("/api/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: selectedApt.id, addServiceId: extraServiceId }),
    });
    const data = await res.json();
    if (data.success && data.appointment) {
      setSelectedApt(data.appointment);
      setExtraServiceId("");
      await loadPos();
      notify("✅ تمت إضافة الخدمة للفاتورة");
    }
  };

  const handleSettle = async () => {
    if (!selectedApt || settling) return;
    setSettling(true);
    const discNum = Math.max(0, parseFloat(discount) || 0);
    const gross = Number(selectedApt.totalPrice || 0);
    const net = Math.max(0, gross - discNum);
    try {
      const res = await fetch("/api/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedApt.id,
          discount: discNum,
          finalPrice: net,
          paymentMethod,
          paymentStatus: "PAID",
          status: "DONE",
          settledBy: currentUser?.username || "cashier",
        }),
      });
      const data = await res.json();
      if (data.success) {
        setReceiptApt(data.appointment);
        setSelectedApt(null);
        await loadPos();
        notify(`✅ تم تحصيل ${net} ج.م وإصدار الإيصال`);
      } else {
        alert(data.error || "حدث خطأ أثناء التحصيل");
      }
    } finally {
      setSettling(false);
    }
  };

  const readyQueue = appointments.filter((a) => a.status === "READY_FOR_CASHIER");
  const openQueue = appointments.filter(
    (a) => a.status === "CONFIRMED" || a.status === "IN_PROGRESS" || a.status === "PENDING"
  );
  const settledToday = appointments.filter((a) => a.status === "DONE" && a.paymentStatus === "PAID");
  const isLadies = salon?.gender === "WOMENS";
  const isSupervisor =
    currentUser &&
    (normalizeRole(currentUser.role) === "OWNER" || normalizeRole(currentUser.role) === "SALON_ADMIN");

  if (!currentUser || loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center" dir="rtl">
        <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
      </div>
    );
  }

  const netCalc = selectedApt
    ? Math.max(0, Number(selectedApt.totalPrice || 0) - Math.max(0, parseFloat(discount) || 0))
    : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900" dir="rtl">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-5 py-2.5 rounded-2xl text-xs font-black shadow-2xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 print:hidden">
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
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                  شاشة الكاشير ونقطة البيع (POS)
                </span>
              </div>
              <p className="text-xs text-slate-500 font-bold">
                الكاشير: {currentUser.name} ({getRoleLabelAr(currentUser.role)})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadPos}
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
            {isSupervisor && (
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

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6 print:hidden">
        {/* Shift KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200">
            <div className="text-xs font-bold text-slate-500">جاهز للتحصيل من المتخصصين</div>
            <div className="text-2xl font-black text-emerald-600 mt-1">{readyQueue.length}</div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200">
            <div className="text-xs font-bold text-slate-500">تذاكر مفتوحة بالصالة</div>
            <div className="text-2xl font-black text-amber-600 mt-1">{openQueue.length}</div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200">
            <div className="text-xs font-bold text-slate-500">فواتير محصّلة</div>
            <div className="text-2xl font-black text-slate-900 mt-1">{settledToday.length}</div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200">
            <div className="text-xs font-bold text-slate-500">إجمالي رصيد خزينة المركز</div>
            <div className="text-2xl font-black text-teal-700 mt-1">
              {Number(treasury.balance || 0).toLocaleString()} ج.م
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Queues Column */}
          <div className="lg:col-span-7 space-y-5">
            {/* Ready from Specialist */}
            <section className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
              <h2 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <CheckCircle size={17} className="text-emerald-600" />
                <span>واردة من المتخصصين — جاهزة للدفع ({readyQueue.length})</span>
              </h2>
              {readyQueue.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400 font-bold">
                  لا توجد تذاكر محوّلة من الكراسي حالياً
                </div>
              ) : (
                <div className="space-y-2.5">
                  {readyQueue.map((apt) => (
                    <button
                      key={apt.id}
                      type="button"
                      onClick={() => handleSelectTicket(apt)}
                      className={`w-full text-right p-4 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between gap-3 ${
                        selectedApt?.id === apt.id
                          ? "bg-emerald-50 border-emerald-500"
                          : "bg-slate-50 border-slate-200 hover:border-emerald-300"
                      }`}
                    >
                      <div>
                        <div className="font-black text-sm text-slate-900">{apt.customerName}</div>
                        <div className="text-xs text-slate-500">
                          {apt.appointmentNo} • {apt.items?.map((i: any) => i.serviceName).join(" + ")}
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <div className="font-black text-base text-emerald-700">
                          {apt.finalPrice || apt.totalPrice} ج.م
                        </div>
                        <span className="text-[10px] font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          فتح للسداد ←
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Open Bookings/Chairs if customer wants early checkout */}
            {openQueue.length > 0 && (
              <section className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
                <h2 className="font-black text-xs text-slate-600">
                  تذاكر قيد التنفيذ / مؤكدة بالصالة ({openQueue.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {openQueue.map((apt) => (
                    <button
                      key={apt.id}
                      type="button"
                      onClick={() => handleSelectTicket(apt)}
                      className={`text-right p-3 rounded-2xl border text-xs transition cursor-pointer ${
                        selectedApt?.id === apt.id
                          ? "bg-amber-50 border-amber-400"
                          : "bg-slate-50 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="font-black text-slate-900">{apt.customerName}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {apt.items?.map((i: any) => i.serviceName).join(" + ") || "تذكرة صالة"}
                      </div>
                      <div className="font-black text-teal-700 mt-1">
                        {apt.finalPrice || apt.totalPrice} ج.م
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Recent Paid Receipts */}
            <section className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
              <h2 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <Receipt size={16} className="text-teal-600" />
                <span>أحدث الفواتير المسددة ({settledToday.length})</span>
              </h2>
              <div className="divide-y divide-slate-100">
                {settledToday.slice(0, 8).map((apt) => (
                  <div key={apt.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-black text-slate-900">{apt.customerName}</span>{" "}
                      <span className="text-slate-400 font-mono">({apt.appointmentNo})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-teal-700">{apt.finalPrice} ج.م</span>
                      <button
                        type="button"
                        onClick={() => setReceiptApt(apt)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer size={12} />
                        <span>إيصال</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Checkout Register Panel */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl p-6 border-2 border-slate-200 sticky top-20 space-y-4 shadow-sm">
              <h2 className="font-black text-base text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <DollarSign size={18} className="text-emerald-600" />
                <span>صندوق التحصيل وإصدار الفاتورة</span>
              </h2>

              {!selectedApt ? (
                <div className="py-14 text-center space-y-2 text-slate-400">
                  <Receipt size={38} className="mx-auto text-slate-300" />
                  <p className="text-xs font-bold">
                    اختر فاتورة من قائمة "واردة من المتخصصين" للتحصيل والطباعة
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-black text-sm text-slate-900">{selectedApt.customerName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{selectedApt.appointmentNo}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedApt(null)}
                      className="p-1 rounded-lg hover:bg-slate-200 cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>

                  {/* Line Items */}
                  <div className="space-y-1.5 text-xs border-b border-slate-100 pb-3">
                    {selectedApt.items?.map((item: any) => (
                      <div key={item.id} className="flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-800">{item.serviceName}</span>
                          {item.staffName && (
                            <span className="text-[10px] text-slate-400 mr-1.5">({item.staffName})</span>
                          )}
                        </div>
                        <span className="font-black text-slate-900">{item.price} ج.م</span>
                      </div>
                    ))}
                  </div>

                  {/* Optional Quick Add Service */}
                  {services.length > 0 && (
                    <div className="flex items-center gap-2">
                      <select
                        value={extraServiceId}
                        onChange={(e) => setExtraServiceId(e.target.value)}
                        className="inp text-xs flex-1"
                      >
                        <option value="">+ إضافة خدمة إضافية قبل الدفع...</option>
                        {services.map((srv) => (
                          <option key={srv.id} value={srv.id}>
                            {srv.nameAr || srv.name} ({srv.discountPrice || srv.price} ج.م)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddExtraService}
                        disabled={!extraServiceId}
                        className="px-3 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black disabled:opacity-40 cursor-pointer"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  )}

                  {/* Discount & Method */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-600 mb-1">خصم (ج.م)</label>
                      <input
                        type="number"
                        min={0}
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        className="inp"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 mb-1">طريقة الدفع</label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="inp"
                      >
                        <option value="CASH">كاش (نقدي)</option>
                        <option value="CARD">فيزا / ماستر كارد</option>
                        <option value="INSTAPAY">إنستاباي / محفظة</option>
                      </select>
                    </div>
                  </div>

                  {/* Method quick chips */}
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-black">
                    {[
                      { id: "CASH", label: "كاش", icon: Wallet },
                      { id: "CARD", label: "كارت", icon: CreditCard },
                      { id: "INSTAPAY", label: "إنستاباي", icon: DollarSign },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`py-2 rounded-xl border flex items-center justify-center gap-1 cursor-pointer ${
                          paymentMethod === m.id
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        <m.icon size={13} />
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between">
                    <span className="text-xs font-black text-emerald-900">المبلغ المستحق للدفع:</span>
                    <span className="text-2xl font-black text-emerald-700">{netCalc} ج.م</span>
                  </div>

                  <button
                    type="button"
                    disabled={settling}
                    onClick={handleSettle}
                    className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle size={18} />
                    <span>{settling ? "جاري التحصيل..." : "اعتماد التحصيل وإصدار الإيصال"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Thermal Receipt Print Modal */}
      {receiptApt && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between print:hidden">
              <span className="font-black text-sm text-slate-900">إيصال السداد</span>
              <button
                type="button"
                onClick={() => setReceiptApt(null)}
                className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="border border-dashed border-slate-300 rounded-2xl p-4 space-y-3 text-xs">
              <div className="text-center space-y-1 border-b border-dashed border-slate-200 pb-3">
                {salon?.logoUrl && (
                  <img
                    src={salon.logoUrl}
                    alt=""
                    className="w-14 h-14 rounded-2xl object-cover mx-auto border border-slate-200"
                  />
                )}
                <div className="font-black text-base text-slate-900">{salon?.nameAr || salon?.name}</div>
                <div className="text-[11px] text-slate-500">{salon?.address || salon?.city}</div>
                <div className="font-mono text-[11px] font-bold text-slate-700">
                  #{receiptApt.appointmentNo}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">العميل:</span>
                  <span className="font-black">{receiptApt.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">الدفع:</span>
                  <span className="font-bold">{receiptApt.paymentMethod}</span>
                </div>
              </div>

              <div className="border-t border-b border-dashed border-slate-200 py-2 space-y-1">
                {receiptApt.items?.map((item: any) => (
                  <div key={item.id} className="flex justify-between">
                    <span>{item.serviceName}</span>
                    <span className="font-bold">{item.price} ج.م</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                {Number(receiptApt.discount || 0) > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>خصم:</span>
                    <span>-{receiptApt.discount} ج.م</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black text-slate-900">
                  <span>الإجمالي المدفوع:</span>
                  <span>{receiptApt.finalPrice || receiptApt.totalPrice} ج.م</span>
                </div>
              </div>

              <div className="text-center text-[10px] text-slate-400 pt-2 border-t border-dashed border-slate-200">
                شكراً لزيارتكم • نظام مراية (Orca Tech 01018671000)
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer print:hidden"
            >
              <Printer size={15} />
              <span>طباعة الإيصال</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
