"use client";
import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Lock, Unlock, KeyRound, User, Scissors, Sparkles,
  ChevronLeft, Delete, ShieldCheck, RefreshCw, Eye, EyeOff, X
} from "lucide-react";
import { getDashboardPathForUser, getRoleLabelAr, normalizeRole } from "@/lib/role-routing";

type KioskAccount = {
  id: string;
  username: string;
  name: string;
  title: string | null;
  role: string;
  avatarUrl: string | null;
};

type SalonInfo = {
  id: string;
  name: string;
  nameAr: string | null;
  slug: string;
  gender: string;
  city: string | null;
  subCategory: string | null;
  logoUrl: string | null;
  isActive: boolean;
};

export default function SalonStaffKioskPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [salon, setSalon] = useState<SalonInfo | null>(null);
  const [accounts, setAccounts] = useState<KioskAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [blockedError, setBlockedError] = useState("");

  // Admin Unlock Guard: salon admin must unlock kiosk on this device (or come straight from logged-in admin dashboard)
  const [kioskUnlocked, setKioskUnlocked] = useState(false);
  const [unlockForm, setUnlockForm] = useState({ username: "", password: "", pinCode: "" });
  const [unlockLoading, setUnlockLoading] = useState(false);
  const [unlockError, setUnlockError] = useState("");
  const [showPass, setShowPass] = useState(false);

  // Selected Staff PIN Keypad Modal
  const [selectedStaff, setSelectedStaff] = useState<KioskAccount | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinLoading, setPinLoading] = useState(false);

  const loadKiosk = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setBlockedError("");
    try {
      const res = await fetch(`/api/salon-kiosk?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || data.inactive) {
        setBlockedError(data.error || "المركز غير متاح أو معطّل حالياً");
        setSalon(data.salon || null);
      } else {
        setSalon(data.salon);
        setAccounts(data.accounts || []);
        // Check if this device was unlocked by Salon Admin or Maestro
        const unlockedFlag = localStorage.getItem(`meraya_kiosk_unlocked_${slug}`);
        const savedUserRaw = localStorage.getItem("meraya_admin_user");
        let isAuthorizedAdminSession = false;
        if (savedUserRaw) {
          try {
            const parsed = JSON.parse(savedUserRaw);
            if (parsed.role === "OWNER" || (parsed.role === "SALON_ADMIN" && parsed.salonId === data.salon.id)) {
              isAuthorizedAdminSession = true;
            }
          } catch {}
        }
        if (unlockedFlag === "1" || isAuthorizedAdminSession) {
          localStorage.setItem(`meraya_kiosk_unlocked_${slug}`, "1");
          setKioskUnlocked(true);
        }
      }
    } catch {
      setBlockedError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadKiosk();
  }, [loadKiosk]);

  const handleAdminUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockLoading(true);
    setUnlockError("");
    try {
      const res = await fetch("/api/salon-kiosk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UNLOCK_KIOSK", slug, ...unlockForm }),
      });
      const data = await res.json();
      if (data.success && data.unlocked) {
        localStorage.setItem(`meraya_kiosk_unlocked_${slug}`, "1");
        setKioskUnlocked(true);
      } else {
        setUnlockError(data.error || "بيانات الأدمن غير صحيحة");
      }
    } catch {
      setUnlockError("خطأ في الاتصال بالخادم");
    } finally {
      setUnlockLoading(false);
    }
  };

  const handleLockKiosk = () => {
    localStorage.removeItem(`meraya_kiosk_unlocked_${slug}`);
    setKioskUnlocked(false);
    setSelectedStaff(null);
  };

  const submitPin = useCallback(async (acc: KioskAccount, code: string) => {
    if (!code || pinLoading) return;
    setPinLoading(true);
    setPinError("");
    try {
      const res = await fetch("/api/salon-kiosk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, userId: acc.id, pinCode: code }),
      });
      const data = await res.json();
      if (data.success && data.user) {
        localStorage.setItem("meraya_admin_user", JSON.stringify(data.user));
        router.push(getDashboardPathForUser(data.user));
      } else {
        setPinError(data.error || "كود الـ PIN غير صحيح");
        setPinInput("");
      }
    } catch {
      setPinError("تعذر الاتصال بالخادم");
    } finally {
      setPinLoading(false);
    }
  }, [slug, pinLoading, router]);

  const pressDigit = (d: string) => {
    if (!selectedStaff || pinInput.length >= 6 || pinLoading) return;
    const next = pinInput + d;
    setPinInput(next);
    setPinError("");
    if (next.length === 6) {
      submitPin(selectedStaff, next);
    }
  };

  const roleStyle = (role: string) => {
    const r = normalizeRole(role);
    if (r === "SALON_ADMIN" || r === "OWNER") return "bg-amber-500/20 border-amber-400/50 text-amber-200";
    if (r === "COORDINATOR") return "bg-sky-500/20 border-sky-400/50 text-sky-200";
    if (r === "CASHIER") return "bg-emerald-500/20 border-emerald-400/50 text-emerald-200";
    return "bg-rose-500/20 border-rose-400/50 text-rose-200";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center" dir="rtl">
        <div className="w-12 h-12 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (blockedError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4" dir="rtl">
        <div className="bg-white border-2 border-rose-200 rounded-3xl p-8 max-w-md w-full text-center shadow-xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <Lock size={30} />
          </div>
          <h1 className="text-xl font-black text-slate-900">{salon?.nameAr || salon?.name || "شاشة دخول الطاقم"}</h1>
          <p className="text-sm text-rose-700 font-bold leading-relaxed">{blockedError}</p>
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-black text-teal-700 hover:underline">
            <ChevronLeft size={14} />
            <span>العودة لمنصة مراية</span>
          </Link>
        </div>
      </div>
    );
  }

  // Step 1: Admin Unlock Gate (if device hasn't been unlocked by this salon's Admin yet)
  if (!kioskUnlocked) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 flex items-center justify-center p-4" dir="rtl">
        <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center mx-auto overflow-hidden">
              {salon?.logoUrl ? (
                <img src={salon.logoUrl} alt="" className="w-full h-full object-cover" />
              ) : salon?.gender === "WOMENS" ? (
                <Sparkles size={28} className="text-rose-500" />
              ) : (
                <Scissors size={28} className="text-teal-700" />
              )}
            </div>
            <h1 className="text-lg font-black text-slate-900">{salon?.nameAr || salon?.name}</h1>
            <p className="text-xs font-bold text-teal-700">
              🔐 تفعيل صفحة دخول الطاقم (بواسطة أدمن المركز)
            </p>
            <p className="text-[11px] text-slate-500">
              أدخل حساب الأدمن الخاص بالمركز لفتح أيقونات دخول الموظفين بالـ PIN على هذا الجهاز
            </p>
          </div>

          <form onSubmit={handleAdminUnlock} className="space-y-3 text-xs" autoComplete="off">
            <div>
              <label className="block font-bold text-slate-700 mb-1">يوزر أدمن المركز</label>
              <input
                required
                type="text"
                value={unlockForm.username}
                onChange={(e) => setUnlockForm({ ...unlockForm, username: e.target.value })}
                placeholder={slug}
                className="inp"
                autoComplete="off"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">كلمة المرور</label>
              <div className="relative">
                <input
                  required
                  type={showPass ? "text" : "password"}
                  value={unlockForm.password}
                  onChange={(e) => setUnlockForm({ ...unlockForm, password: e.target.value })}
                  placeholder="••••••••"
                  className="inp pl-10"
                  autoComplete="new-password"
                />
                <button type="button" onClick={() => setShowPass(!showPass)} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">كود الأمان (PIN)</label>
              <input
                required
                type="password"
                value={unlockForm.pinCode}
                onChange={(e) => setUnlockForm({ ...unlockForm, pinCode: e.target.value.replace(/\D/g, "") })}
                placeholder="••••••"
                maxLength={8}
                inputMode="numeric"
                className="inp tracking-widest"
              />
            </div>

            {unlockError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold text-center">
                {unlockError}
              </div>
            )}

            <button
              type="submit"
              disabled={unlockLoading}
              className="w-full py-3.5 rounded-2xl btn-teal text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              <Unlock size={16} />
              <span>{unlockLoading ? "جاري الفتح..." : "فتح شاشة دخول الطاقم"}</span>
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-400">
            <Link href="/admin" className="text-teal-700 hover:underline">دخول الإدارة المباشر ↗</Link>
            <Link href="/" className="hover:text-slate-600">← الرئيسية</Link>
          </div>
        </div>
      </div>
    );
  }

  const isLadies = salon?.gender === "WOMENS";

  // Step 2: Unlocked Quick PIN Avatar Grid (Dakn El-Basha Style!)
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 text-white flex flex-col justify-between p-4 sm:p-8" dir="rtl">
      <div className="max-w-5xl w-full mx-auto space-y-6">
        {/* Top Bar */}
        <header className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-white p-1.5 overflow-hidden shadow-lg shrink-0 flex items-center justify-center">
              {salon?.logoUrl ? (
                <img src={salon.logoUrl} alt="" className="w-full h-full object-cover rounded-xl" />
              ) : isLadies ? (
                <Sparkles size={26} className="text-rose-600" />
              ) : (
                <Scissors size={26} className="text-teal-700" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-white">{salon?.nameAr || salon?.name}</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[10px] font-black">
                  شاشة دخول الطاقم السريعة
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {salon?.city || "مراية"} • اضغط على اسمك وصورتك وأدخل كود الـ PIN فقط للدخول
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadKiosk}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              title="تحديث الطاقم"
            >
              <RefreshCw size={16} />
            </button>
            <button
              type="button"
              onClick={handleLockKiosk}
              className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lock size={14} />
              <span>قفل الشاشة</span>
            </button>
            <Link
              href="/admin"
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
            >
              دخول بيوزر وباسوورد
            </Link>
          </div>
        </header>

        {/* Staff Avatar Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {accounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => {
                setSelectedStaff(acc);
                setPinInput("");
                setPinError("");
              }}
              className="group bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 hover:border-amber-400/60 rounded-3xl p-5 text-center transition-all duration-200 hover:-translate-y-1 shadow-xl cursor-pointer flex flex-col items-center gap-3"
            >
              <div className="w-24 h-24 rounded-3xl overflow-hidden border-2 border-white/25 group-hover:border-amber-400 shadow-lg bg-slate-800 flex items-center justify-center transition-transform group-hover:scale-105">
                {acc.avatarUrl ? (
                  <img src={acc.avatarUrl} alt={acc.name} className="w-full h-full object-cover" />
                ) : (
                  <User size={36} className="text-slate-300" />
                )}
              </div>
              <div>
                <div className="font-black text-base text-white">{acc.name}</div>
                <div className="text-xs font-bold text-slate-300 mt-0.5">
                  {acc.title || getRoleLabelAr(acc.role)}
                </div>
              </div>
              <span className={`px-3 py-1 rounded-full border text-[11px] font-black inline-flex items-center gap-1 ${roleStyle(acc.role)}`}>
                <KeyRound size={12} />
                <span>{getRoleLabelAr(acc.role)}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Footer Signature */}
      <footer className="text-center pt-8 text-xs text-slate-400 font-bold">
        منظومة مراية لإدارة الصالونات • تطوير شركة أوركا (Orca Tech) • 01018671000
      </footer>

      {/* PIN Keypad Modal */}
      {selectedStaff && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="bg-slate-900 border-2 border-amber-400/40 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-5 text-center">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-black text-amber-300">
                <ShieldCheck size={16} />
                <span>أدخل كود الـ PIN الخاص بك</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStaff(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-amber-400 bg-slate-800">
                {selectedStaff.avatarUrl ? (
                  <img src={selectedStaff.avatarUrl} alt={selectedStaff.name} className="w-full h-full object-cover" />
                ) : (
                  <User size={32} className="text-slate-300 m-auto mt-5" />
                )}
              </div>
              <div className="text-base font-black text-white">{selectedStaff.name}</div>
              <div className="text-xs text-slate-400">{selectedStaff.title || getRoleLabelAr(selectedStaff.role)}</div>
            </div>

            {/* PIN Dots Display */}
            <div className="flex items-center justify-center gap-2.5 py-2" dir="ltr">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className={`w-9 h-11 rounded-xl border-2 flex items-center justify-center font-black text-lg transition ${
                    idx < pinInput.length
                      ? "bg-amber-400 text-slate-950 border-amber-300"
                      : "bg-slate-800 text-slate-500 border-slate-700"
                  }`}
                >
                  {idx < pinInput.length ? "•" : ""}
                </div>
              ))}
            </div>

            {pinError && (
              <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold">
                {pinError}
              </div>
            )}

            {/* Numeric Touch Keypad */}
            <div className="grid grid-cols-3 gap-2.5" dir="ltr">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => pressDigit(d)}
                  className="py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-black text-lg border border-slate-700 cursor-pointer transition"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPinInput("")}
                className="py-3.5 rounded-2xl bg-slate-800/60 hover:bg-slate-700 text-xs font-black text-slate-300 border border-slate-700 cursor-pointer"
              >
                مسح
              </button>
              <button
                type="button"
                onClick={() => pressDigit("0")}
                className="py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-black text-lg border border-slate-700 cursor-pointer transition"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPinInput((p) => p.slice(0, -1))}
                className="py-3.5 rounded-2xl bg-slate-800/60 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center cursor-pointer"
              >
                <Delete size={18} />
              </button>
            </div>

            <button
              type="button"
              disabled={!pinInput || pinLoading}
              onClick={() => submitPin(selectedStaff, pinInput)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black text-sm cursor-pointer disabled:opacity-40"
            >
              {pinLoading ? "جاري التحقق..." : "تأكيد والدخول"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
