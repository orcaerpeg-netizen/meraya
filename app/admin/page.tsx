"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Scissors, Eye, EyeOff, LogOut, LayoutDashboard, Store,
  Users, Calendar, DollarSign, Settings, Plus, Edit,
  Trash2, CheckCircle, X, Upload, Star, Clock, MapPin,
  ArrowUp, ArrowDown, Menu, ChevronLeft, Shield, Sparkles,
  KeyRound, Power, Search, Copy, ExternalLink, RefreshCw, Zap, Globe
} from "lucide-react";
import { AVATAR_PRESETS } from "@/lib/avatars";
import { getDashboardPathForUser, getRoleLabelAr, isAdminRole, normalizeRole } from "@/lib/role-routing";

type SalonSummary = {
  id: string;
  name: string;
  nameAr: string | null;
  slug: string;
  gender: string;
  isActive: boolean;
  logoUrl: string | null;
  city?: string | null;
};

type CurrentUser = {
  id: string;
  username: string;
  name: string;
  title?: string | null;
  role: string;
  salonId?: string | null;
  avatarUrl?: string | null;
  salon?: SalonSummary | null;
};

async function uploadImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = e.target?.result as string;
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64 }),
      });
      const data = await res.json();
      if (data.url) resolve(data.url);
      else reject(new Error(data.error || "فشل الرفع"));
    };
    reader.readAsDataURL(file);
  });
}

function ImageUploader({ value, onChange, label }: { value: string; onChange: (url: string) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  return (
    <div>
      {label && <label className="block text-gray-700 font-semibold text-xs mb-1.5">{label}</label>}
      <div className="flex items-center gap-3">
        {value && <img src={value} alt="" className="w-16 h-16 rounded-xl object-cover border border-gray-200" />}
        <div>
          <button
            type="button"
            onClick={() => ref.current?.click()}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-50 text-teal-700 font-bold text-xs border border-teal-200 hover:bg-teal-100 transition disabled:opacity-50"
            disabled={loading}
          >
            <Upload size={14} />
            <span>{loading ? "جاري الرفع..." : "رفع صورة"}</span>
          </button>
          <input
            ref={ref}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setLoading(true);
              try {
                const url = await uploadImage(file);
                onChange(url);
              } catch {
                alert("فشل رفع الصورة");
              } finally {
                setLoading(false);
                e.target.value = "";
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  // Maestro can switch into any salon context temporarily ("Impersonate / Manage Salon")
  const [managedSalon, setManagedSalon] = useState<SalonSummary | null>(null);

  const [loginForm, setLoginForm] = useState({ username: "", password: "", pinCode: "" });
  const [showPass, setShowPass] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Data state
  const [salons, setSalons] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [treasury, setTreasury] = useState<any>({ transactions: [], totalIn: 0, totalOut: 0, balance: 0 });
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // Filters in Maestro Salons Directory Tab
  const [salonSearch, setSalonSearch] = useState("");
  const [salonAreaFilter, setSalonAreaFilter] = useState("ALL");
  const [salonStatusFilter, setSalonStatusFilter] = useState("ALL");

  // Modals
  const [salonModal, setSalonModal] = useState(false);
  const [editingSalon, setEditingSalon] = useState<any>(null);
  const [salonForm, setSalonForm] = useState<any>({
    name: "", nameAr: "", slug: "", gender: "WOMENS", subCategory: "صالون شعر وتجميل",
    description: "", phone: "", whatsapp: "", address: "", city: "الشيخ زايد",
    openTime: "10:00", closeTime: "22:00", workDays: "sat,sun,mon,tue,wed,thu,fri",
    logoUrl: "", coverUrl: "", websiteUrl: "", partnerAppUrl: "", partnerBranchId: "", partnerBranchCode: "",
  });

  const [credSalon, setCredSalon] = useState<any>(null);
  const [syncingTarget, setSyncingTarget] = useState<string | null>(null);

  const [serviceModal, setServiceModal] = useState(false);
  const [editingService, setEditingService] = useState<any>(null);
  const [serviceForm, setServiceForm] = useState({
    nameAr: "", name: "", price: "", discountPrice: "", duration: "45", gender: "WOMENS", description: "",
  });

  const [txModal, setTxModal] = useState(false);
  const [txForm, setTxForm] = useState({ type: "IN", category: "OTHER", amount: "", description: "", paymentMethod: "CASH" });

  const [userModal, setUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [userForm, setUserForm] = useState({
    username: "", password: "123456789", pinCode: "333333", name: "", title: "متخصص", role: "SPECIALIST", avatarUrl: AVATAR_PRESETS[2],
  });

  // Self Security / Profile Update State
  const [profileForm, setProfileForm] = useState({
    name: "", title: "", password: "", pinCode: "", avatarUrl: "",
  });
  const [profileSaving, setProfileSaving] = useState(false);

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? "" : cur)), 3500);
  };

  useEffect(() => {
    const saved = localStorage.getItem("meraya_admin_user");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (!isAdminRole(parsed.role)) {
          router.replace(getDashboardPathForUser(parsed));
          return;
        }
        setCurrentUser(parsed);
        setProfileForm({
          name: parsed.name || "",
          title: parsed.title || "",
          password: "",
          pinCode: "",
          avatarUrl: parsed.avatarUrl || AVATAR_PRESETS[0],
        });
      } catch {}
    }
  }, [router]);

  const isOwner = currentUser?.role === "OWNER";
  const activeSalon = isOwner ? managedSalon : currentUser?.salon || null;
  const activeSalonId = isOwner ? managedSalon?.id || null : currentUser?.salonId || null;

  useEffect(() => {
    if (!currentUser) return;
    loadAll();
  }, [currentUser, activeSalonId]);

  async function loadAll() {
    if (!currentUser) return;
    setLoading(true);
    try {
      const qsSalon = activeSalonId ? `salonId=${encodeURIComponent(activeSalonId)}` : "";
      const [salonsRes, aptsRes, txRes, usersRes, svcRes] = await Promise.all([
        fetch(isOwner ? "/api/salons?includeInactive=1&limit=200" : `/api/salons?limit=200`),
        fetch(`/api/appointments?${qsSalon}`),
        fetch(`/api/treasury?${qsSalon}`, { headers: { "x-meraya-role": currentUser.role || "SALON_ADMIN" } }),
        fetch(`/api/auth/users?${qsSalon}`),
        activeSalonId ? fetch(`/api/services?${qsSalon}`) : Promise.resolve(null),
      ]);

      const [s, a, t, u, sv] = await Promise.all([
        salonsRes.json(),
        aptsRes.json(),
        txRes.json(),
        usersRes.json(),
        svcRes ? svcRes.json() : Promise.resolve({ services: [] }),
      ]);

      setSalons(s.salons || []);
      setAppointments(a.appointments || []);
      setTreasury(t);
      setUsers(u.users || []);
      setServices(sv?.services || []);
    } catch {}
    setLoading(false);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(loginForm),
    });
    const data = await res.json();
    setLoginLoading(false);
    if (data.success) {
      localStorage.setItem("meraya_admin_user", JSON.stringify(data.user));
      if (!isAdminRole(data.user.role)) {
        router.replace(getDashboardPathForUser(data.user));
        return;
      }
      setCurrentUser(data.user);
      setManagedSalon(null);
      setProfileForm({
        name: data.user.name || "",
        title: data.user.title || "",
        password: "",
        pinCode: "",
        avatarUrl: data.user.avatarUrl || AVATAR_PRESETS[0],
      });
    } else {
      setLoginError(data.error || "بيانات الدخول غلط");
    }
  }

  function handleLogout() {
    setCurrentUser(null);
    setManagedSalon(null);
    localStorage.removeItem("meraya_admin_user");
  }

  function openStaffKioskForSalon(slug: string) {
    localStorage.setItem(`meraya_kiosk_unlocked_${slug}`, "1");
    window.open(`/salon/${slug}/staff`, "_blank", "noopener,noreferrer");
  }

  // ── SALON CRUD & TOGGLE (MAESTRO POWER) ──
  async function handleSaveSalon(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...salonForm };
    if (!payload.slug) {
      payload.slug = (payload.name || payload.nameAr || "")
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^\w-]/g, "");
    }
    const body = editingSalon ? { id: editingSalon.id, ...payload } : payload;
    const res = await fetch("/api/salons", {
      method: editingSalon ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.success) {
      setSalonModal(false);
      await loadAll();
      notify(editingSalon ? "تم تحديث بيانات المركز بنجاح" : "تمت إضافة المركز وإنشاء حساباته الموحدة بنجاح");
    } else {
      alert(data.error);
    }
  }

  async function toggleSalonActive(salon: any) {
    const res = await fetch("/api/salons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: salon.id, isActive: !salon.isActive }),
    });
    const data = await res.json();
    if (data.success) {
      await loadAll();
      notify(`${!salon.isActive ? "✅ تم تفعيل" : "⛔ تم تعطيل"} مركز ${salon.nameAr || salon.name}`);
    }
  }

  async function handleSyncPartner(salonId?: string) {
    const key = salonId || "ALL";
    setSyncingTarget(key);
    try {
      const res = await fetch("/api/salons/sync-partner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(salonId ? { salonId } : { syncAll: true }),
      });
      const data = await res.json();
      if (data.success) {
        await loadAll();
        notify(
          salonId
            ? `⚡ تمت المزامنة الحية (${data.syncedServices || 0} خدمة • ${data.syncedStaff || 0} متخصص)`
            : `⚡ تمت مزامنة ${data.count || 0} مراكز متصلة بالمنصة بنجاح`
        );
      } else {
        notify(data.error || "تعذر الاتصال بتطبيق الشريك حالياً");
      }
    } finally {
      setSyncingTarget(null);
    }
  }

  async function deleteSalon(id: string) {
    if (!confirm("مؤكد حذف المركز نهائياً بكل خدماته وحساباته؟")) return;
    await fetch("/api/salons", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await loadAll();
    notify("تم حذف المركز");
  }

  // ── SERVICES CRUD (SALON LEVEL) ──
  async function handleSaveService(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSalonId) return;
    const payload = {
      salonId: activeSalonId,
      nameAr: serviceForm.nameAr,
      name: serviceForm.name || serviceForm.nameAr,
      price: parseFloat(serviceForm.price) || 0,
      discountPrice: serviceForm.discountPrice ? parseFloat(serviceForm.discountPrice) : null,
      duration: parseInt(serviceForm.duration, 10) || 30,
      gender: serviceForm.gender,
      description: serviceForm.description,
    };
    const res = await fetch("/api/services", {
      method: editingService ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingService ? { id: editingService.id, ...payload } : payload),
    });
    const data = await res.json();
    if (data.success) {
      setServiceModal(false);
      await loadAll();
      notify("تم حفظ الخدمة بنجاح");
    }
  }

  async function handleDeleteService(id: string) {
    if (!confirm("حذف هذه الخدمة؟")) return;
    await fetch("/api/services", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await loadAll();
  }

  // ── APPOINTMENTS & TREASURY ──
  async function handleUpdateAppointment(id: string, updates: any) {
    await fetch("/api/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...updates }),
    });
    await loadAll();
  }

  async function handleAddTx(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/treasury", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...txForm,
        salonId: activeSalonId || null,
        amount: parseFloat(txForm.amount),
        createdBy: currentUser?.name || "admin",
      }),
    });
    setTxModal(false);
    setTxForm({ type: "IN", category: "OTHER", amount: "", description: "", paymentMethod: "CASH" });
    await loadAll();
    notify("تم ترحيل الحركة المالية للخزينة");
  }

  // ── USERS / KIOSK PIN ACCOUNTS CRUD ──
  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    const targetSalonId = editingUser ? editingUser.salonId : activeSalonId || null;
    const payload: any = {
      ...userForm,
      salonId: targetSalonId,
      callerRole: currentUser?.role,
      callerId: currentUser?.id,
      callerSalonId: activeSalonId,
    };

    const res = await fetch("/api/auth/users", {
      method: editingUser ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingUser ? { id: editingUser.id, ...payload } : payload),
    });
    const data = await res.json();
    if (data.success) {
      setUserModal(false);
      await loadAll();
      notify(editingUser ? "تم تحديث بيانات الموظف والـ PIN بنجاح" : "تمت إضافة الموظف بأفاتار وكود PIN بنجاح");
    } else {
      alert(data.error);
    }
  }

  async function toggleUserActive(id: string, isActive: boolean, name: string) {
    if (!confirm(`${isActive ? "تعطيل" : "تفعيل"} حساب ${name}؟`)) return;
    await fetch("/api/auth/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        isActive: !isActive,
        callerRole: currentUser?.role,
        callerSalonId: activeSalonId,
      }),
    });
    await loadAll();
  }

  async function deleteUserAccount(id: string, name: string) {
    if (!confirm(`حذف حساب (${name}) نهائياً؟`)) return;
    await fetch("/api/auth/users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, callerRole: currentUser?.role, callerSalonId: activeSalonId }),
    });
    await loadAll();
  }

  async function handleSelfProfileSave(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    setProfileSaving(true);
    const res = await fetch("/api/auth/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: currentUser.id,
        name: profileForm.name,
        title: profileForm.title,
        avatarUrl: profileForm.avatarUrl,
        ...(profileForm.password ? { password: profileForm.password } : {}),
        ...(profileForm.pinCode ? { pinCode: profileForm.pinCode } : {}),
        callerRole: currentUser.role,
        callerId: currentUser.id,
        callerSalonId: currentUser.salonId,
      }),
    });
    const data = await res.json();
    setProfileSaving(false);
    if (data.success && data.user) {
      const merged = { ...currentUser, ...data.user };
      setCurrentUser(merged);
      localStorage.setItem("meraya_admin_user", JSON.stringify(merged));
      setProfileForm((p) => ({ ...p, password: "", pinCode: "" }));
      await loadAll();
      notify("✅ تم حفظ تعديلات حسابك وكلمة المرور والـ PIN");
    } else {
      alert(data.error || "تعذر الحفظ");
    }
  }

  const statusColor: Record<string, string> = {
    PENDING: "bg-yellow-100 text-yellow-700",
    CONFIRMED: "bg-blue-100 text-blue-700",
    IN_PROGRESS: "bg-purple-100 text-purple-700",
    READY_FOR_CASHIER: "bg-emerald-100 text-emerald-700",
    DONE: "bg-green-100 text-green-700",
    CANCELLED: "bg-red-100 text-red-700",
    NO_SHOW: "bg-gray-100 text-gray-500",
  };
  const statusLabel: Record<string, string> = {
    PENDING: "قيد الانتظار", CONFIRMED: "مؤكد", IN_PROGRESS: "جاري",
    READY_FOR_CASHIER: "عند الكاشير", DONE: "منتهي", CANCELLED: "ملغي", NO_SHOW: "لم يحضر",
  };

  // Tabs dynamically adapt to Maestro Global View vs Specific Salon View
  const tabs = [
    { id: "dashboard", label: "الرئيسية", icon: LayoutDashboard },
    ...(!activeSalon ? [{ id: "salons", label: `الصالونات والمراكز (${salons.length})`, icon: Store }] : []),
    ...(activeSalon ? [{ id: "services", label: "الخدمات والأسعار", icon: Scissors }] : []),
    { id: "appointments", label: "المواعيد والحجوزات", icon: Calendar },
    { id: "treasury", label: "الخزينة والحسابات", icon: DollarSign },
    { id: "staff", label: activeSalon ? "طاقم المركز (PIN)" : "الحسابات والطاقم", icon: Users },
    { id: "settings", label: "الإعدادات وتغيير الباسوورد", icon: Settings },
  ];

  // ───── LOGIN SCREEN ─────
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 via-white to-cyan-50 flex flex-col items-center justify-center p-4" dir="rtl">
        <div className="w-full max-w-sm">
          <div className="text-center mb-6">
            <div className="w-20 h-24 mirror-shimmer rounded-t-full rounded-b-2xl flex items-center justify-center mx-auto mb-3 shadow-xl">
              <div className="w-14 h-18 bg-white/20 backdrop-blur rounded-t-full rounded-b-xl flex items-center justify-center">
                <Scissors size={28} className="text-white" />
              </div>
            </div>
            <h1 className="text-3xl font-black text-gray-900">مراية</h1>
            <p className="text-teal-700 font-bold text-sm">بوابة إدارة المايسترو ومراكز التجميل</p>
          </div>

          <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-6">
            <h2 className="font-black text-gray-900 text-lg mb-5 text-center">تسجيل دخول الإدارة</h2>
            <form onSubmit={handleLogin} className="space-y-4" autoComplete="off">
              <input type="text" name="fake_username" className="hidden" autoComplete="username" />
              <input type="password" name="fake_password" className="hidden" autoComplete="password" />

              <div>
                <label className="block text-gray-700 font-semibold text-xs mb-1.5">اسم المستخدم (أو معرف المركز)</label>
                <input
                  type="text"
                  value={loginForm.username}
                  onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                  className="inp"
                  placeholder="username"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  readOnly
                  onFocus={(e) => e.target.removeAttribute("readonly")}
                />
              </div>

              <div>
                <label className="block text-gray-700 font-semibold text-xs mb-1.5">كلمة المرور</label>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                    className="inp pl-10"
                    placeholder="••••••••"
                    autoComplete="new-password"
                    readOnly
                    onFocus={(e) => e.target.removeAttribute("readonly")}
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-gray-700 font-semibold text-xs mb-1.5">كود الأمان (PIN)</label>
                <div className="relative">
                  <input
                    type={showPin ? "text" : "password"}
                    value={loginForm.pinCode}
                    onChange={(e) => setLoginForm({ ...loginForm, pinCode: e.target.value.replace(/\D/g, "") })}
                    className="inp pl-10 tracking-widest"
                    placeholder="••••••"
                    maxLength={8}
                    autoComplete="off"
                    inputMode="numeric"
                    readOnly
                    onFocus={(e) => e.target.removeAttribute("readonly")}
                  />
                  <button type="button" onClick={() => setShowPin(!showPin)} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                    {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-600 text-xs font-medium text-center">
                  {loginError}
                </div>
              )}

              <button type="submit" disabled={loginLoading} className="w-full py-3.5 rounded-2xl btn-teal text-sm disabled:opacity-50">
                {loginLoading ? "جاري التحقق..." : "دخول لوحة الإدارة 🌿"}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-gray-100 space-y-2 text-center">
              <div className="text-teal-600 font-bold text-xs">
                تطوير شركة أوركا للحلول البرمجية (Orca Tech) 🐬 • 01018671000
              </div>
              <Link href="/" className="inline-flex items-center gap-1.5 text-gray-400 hover:text-gray-600 text-xs font-medium transition">
                <ChevronLeft size={12} />
                العودة للمنصة والدليل العام
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const todayAppts = appointments.filter((a) => a.date === new Date().toISOString().split("T")[0]);
  const pendingAppts = appointments.filter((a) => a.status === "PENDING");
  const canManageUsers = currentUser.role === "OWNER" || currentUser.role === "SALON_ADMIN";

  const filteredSalons = salons.filter((s) => {
    const cityStr = `${s.city || ""} ${s.address || ""}`;
    const areaOk = salonAreaFilter === "ALL" || cityStr.includes(salonAreaFilter);
    const statusOk =
      salonStatusFilter === "ALL" ||
      (salonStatusFilter === "ACTIVE" && s.isActive) ||
      (salonStatusFilter === "INACTIVE" && !s.isActive);
    const q = salonSearch.trim().toLowerCase();
    const textOk =
      !q ||
      (s.nameAr || "").toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q) ||
      cityStr.toLowerCase().includes(q) ||
      (s.phone || "").includes(q);
    return areaOk && statusOk && textOk;
  });

  return (
    <div className="min-h-screen bg-gray-50 flex" dir="rtl">
      {sidebarOpen && <div className="fixed inset-0 bg-black/40 z-20 md:hidden" onClick={() => setSidebarOpen(false)} />}

      <aside className={`fixed top-0 right-0 h-full w-64 bg-white border-l border-gray-100 shadow-xl z-30 flex flex-col transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "translate-x-full"} md:translate-x-0 md:static md:shadow-none md:z-auto`}>
        <div className="p-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-12 mirror-shimmer rounded-t-full rounded-b-xl flex items-center justify-center shrink-0">
              <Scissors size={16} className="text-white" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-gray-900 text-sm truncate">
                {activeSalon ? (activeSalon.nameAr || activeSalon.name) : "مراية | Meraya"}
              </div>
              <div className="text-xs text-teal-600 font-bold truncate">
                {activeSalon ? "لوحة إدارة المركز" : "برج تحكم المايسترو 👑"}
              </div>
            </div>
          </div>
        </div>

        {/* User pill */}
        <div className="mx-3 mt-3 bg-teal-50 rounded-2xl p-3 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center font-black text-sm overflow-hidden shrink-0">
            {currentUser.avatarUrl ? (
              <img src={currentUser.avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              currentUser.name.charAt(0)
            )}
          </div>
          <div className="min-w-0">
            <div className="font-bold text-gray-900 text-xs truncate">{currentUser.name}</div>
            <div className="text-[10px] text-teal-700 font-bold truncate">
              {currentUser.role === "OWNER" ? "👑 المالك (المايسترو)" : currentUser.title || "إدارة المركز"}
            </div>
          </div>
        </div>

        {isOwner && managedSalon && (
          <div className="mx-3 mt-2">
            <button
              type="button"
              onClick={() => { setManagedSalon(null); setActiveTab("salons"); }}
              className="w-full py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-black transition cursor-pointer"
            >
              ↩ العودة لكل المراكز (المايسترو)
            </button>
          </div>
        )}

        <nav className="flex-1 p-3 space-y-1 mt-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === tab.id ? "bg-teal-600 text-white shadow-md shadow-teal-200" : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <tab.icon size={16} />
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-gray-100">
          <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2.5 rounded-2xl text-sm font-bold text-red-500 hover:bg-red-50 transition cursor-pointer">
            <LogOut size={16} />
            <span>تسجيل الخروج</span>
          </button>
          <div className="text-center mt-3 text-[10px] text-teal-500 font-bold">
            Orca Tech 🐬 • 01018671000
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-gray-100 py-2.5 flex flex-wrap items-center justify-between gap-2 px-4 sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <button onClick={() => setSidebarOpen(true)} className="md:hidden p-2 rounded-xl hover:bg-gray-100 transition">
              <Menu size={20} className="text-gray-600" />
            </button>
            <h1 className="font-black text-gray-900 text-sm">
              {tabs.find((t) => t.id === activeTab)?.label || "لوحة الإدارة"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeSalon && (
              <>
                <Link
                  href={`/salon/${activeSalon.slug}/coordinator`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-50 text-sky-800 border border-sky-200 text-xs font-black hover:bg-sky-100 transition"
                >
                  <span>شاشة المنسق</span>
                </Link>
                <Link
                  href={`/salon/${activeSalon.slug}/chair`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-black hover:bg-rose-100 transition"
                >
                  <span>شاشة المتخصص</span>
                </Link>
                <Link
                  href={`/salon/${activeSalon.slug}/pos`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-black hover:bg-emerald-100 transition"
                >
                  <span>شاشة الكاشير</span>
                </Link>
                <button
                  type="button"
                  onClick={() => openStaffKioskForSalon(activeSalon.slug)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black shadow-sm transition cursor-pointer"
                >
                  <KeyRound size={13} />
                  <span>بوابة دخول الطاقم (PIN)</span>
                </button>
              </>
            )}
            <Link href="/" target="_blank" className="text-xs px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold transition">
              عرض المنصة ↗
            </Link>
            <a href="/printable-card-3qr.html" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 text-xs font-bold hover:bg-amber-100 transition border border-amber-200">
              كارت 3-QR
            </a>
            <a href="/api/desktop-installer?target=admin" download className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-50 text-teal-700 text-xs font-bold hover:bg-teal-100 transition border border-teal-200">
              تثبيت للديسكتوب
            </a>
          </div>
        </header>

        <main className="flex-1 p-4 overflow-auto">
          {toastMsg && (
            <div className="max-w-5xl mb-4 bg-emerald-50 border-2 border-emerald-200 text-emerald-800 rounded-2xl px-4 py-3 text-xs font-black flex items-center justify-between">
              <span>{toastMsg}</span>
              <button onClick={() => setToastMsg("")}><X size={14} /></button>
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-20">
              <div className="w-10 h-10 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
            </div>
          )}

          {/* ── DASHBOARD TAB ── */}
          {!loading && activeTab === "dashboard" && (
            <div className="space-y-5 max-w-5xl fade-in">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  activeSalon
                    ? { label: "الخدمات المتاحة", value: services.length, icon: Scissors, color: "bg-teal-50 text-teal-600" }
                    : { label: "مراكز نشطة / الكل", value: `${salons.filter((s) => s.isActive).length} / ${salons.length}`, icon: Store, color: "bg-teal-50 text-teal-600" },
                  { label: "مواعيد اليوم", value: todayAppts.length, icon: Calendar, color: "bg-blue-50 text-blue-600" },
                  { label: "قيد الانتظار", value: pendingAppts.length, icon: Clock, color: "bg-amber-50 text-amber-600" },
                  { label: "رصيد الخزينة", value: `${(treasury.balance || 0).toFixed(0)} ج`, icon: DollarSign, color: "bg-green-50 text-green-600" },
                ].map((kpi, i) => (
                  <div key={i} className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
                    <div className={`w-10 h-10 rounded-2xl ${kpi.color} flex items-center justify-center mb-3`}>
                      <kpi.icon size={18} />
                    </div>
                    <div className="font-black text-2xl text-gray-900">{kpi.value}</div>
                    <div className="text-xs text-gray-400 font-medium mt-0.5">{kpi.label}</div>
                  </div>
                ))}
              </div>

              {activeSalon && (
                <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 rounded-3xl p-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-lg">
                  <div>
                    <div className="font-black text-base mb-1">👥 شاشة دخول الطاقم السريعة بالأفاتار والـ PIN</div>
                    <p className="text-xs text-teal-100">
                      افتح هذه الشاشة على جهاز الاستقبال أو التابلت ليدخل كل موظف بصورته وكود الـ PIN فقط بدون باسوورد.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openStaffKioskForSalon(activeSalon.slug)}
                    className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-2 cursor-pointer"
                  >
                    <KeyRound size={15} />
                    <span>تشغيل شاشة دخول الطاقم الآن</span>
                  </button>
                </div>
              )}

              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="flex items-center justify-between p-5 border-b border-gray-50">
                  <h3 className="font-black text-gray-900">أحدث المواعيد والحجوزات</h3>
                  <button onClick={() => setActiveTab("appointments")} className="text-teal-600 text-xs font-bold cursor-pointer">عرض الكل</button>
                </div>
                <div className="divide-y divide-gray-50">
                  {appointments.slice(0, 6).map((apt) => (
                    <div key={apt.id} className="flex items-center justify-between p-4">
                      <div>
                        <div className="font-bold text-gray-900 text-sm">
                          {apt.customerName}
                          {!activeSalon && apt.salon && (
                            <span className="text-xs text-teal-700 mr-2">({apt.salon.nameAr || apt.salon.name})</span>
                          )}
                        </div>
                        <div className="text-xs text-gray-400">{apt.date} • {apt.timeSlot}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`badge text-xs ${statusColor[apt.status] || "bg-gray-100 text-gray-500"}`}>
                          {statusLabel[apt.status] || apt.status}
                        </span>
                        <span className="font-black text-teal-600 text-sm">{apt.finalPrice} ج</span>
                      </div>
                    </div>
                  ))}
                  {appointments.length === 0 && (
                    <div className="text-center py-8 text-gray-300 text-sm">لا توجد مواعيد بعد</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── MAESTRO SALONS MANAGEMENT TAB ── */}
          {!loading && activeTab === "salons" && !activeSalon && (
            <div className="max-w-5xl fade-in space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-black text-gray-900 text-lg">
                    إدارة الصالونات ومراكز التجميل ({filteredSalons.length} / {salons.length})
                  </h2>
                  <p className="text-xs text-gray-500">فعّل أو عطّل أي مركز بضغطة واحدة، أو اعرض بيانات الدخول الموحدة وادخل لوحته</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={syncingTarget === "ALL"}
                    onClick={() => handleSyncPartner()}
                    className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw size={14} className={syncingTarget === "ALL" ? "animate-spin" : ""} />
                    <span>{syncingTarget === "ALL" ? "جاري المزامنة..." : "مزامنة الشركاء لايف"}</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingSalon(null);
                      setSalonForm({
                        name: "", nameAr: "", slug: "", gender: "WOMENS", subCategory: "صالون شعر وتجميل",
                        description: "", phone: "", whatsapp: "", address: "", city: "الشيخ زايد",
                        openTime: "10:00", closeTime: "22:00", workDays: "sat,sun,mon,tue,wed,thu,fri",
                        logoUrl: "", coverUrl: "", websiteUrl: "", partnerAppUrl: "", partnerBranchId: "", partnerBranchCode: "",
                      });
                      setSalonModal(true);
                    }}
                    className="btn-teal flex items-center gap-2 px-4 py-2.5 text-xs font-black"
                  >
                    <Plus size={16} />
                    <span>إضافة مركز جديد + حساباته</span>
                  </button>
                </div>
              </div>

              {/* Search & Filter */}
              <div className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm space-y-3">
                <div className="relative">
                  <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={salonSearch}
                    onChange={(e) => setSalonSearch(e.target.value)}
                    placeholder="بحث باسم المركز أو اليوزر أو المنطقة أو التليفون..."
                    className="inp pr-10"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <div className="flex flex-wrap gap-1.5">
                    {["ALL", "الشيخ زايد", "6 أكتوبر", "القاهرة"].map((area) => (
                      <button
                        key={area}
                        type="button"
                        onClick={() => setSalonAreaFilter(area)}
                        className={`px-3 py-1.5 rounded-xl border cursor-pointer ${
                          salonAreaFilter === area ? "bg-teal-600 text-white border-teal-600" : "bg-gray-50 text-gray-600 border-gray-200"
                        }`}
                      >
                        {area === "ALL" ? "كل المناطق" : area}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "ALL", label: "الكل" },
                      { id: "ACTIVE", label: "✅ نشط" },
                      { id: "INACTIVE", label: "⛔ معطّل" },
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setSalonStatusFilter(st.id)}
                        className={`px-3 py-1.5 rounded-xl border cursor-pointer ${
                          salonStatusFilter === st.id ? "bg-gray-900 text-white border-gray-900" : "bg-gray-50 text-gray-600 border-gray-200"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {filteredSalons.map((salon) => (
                  <div
                    key={salon.id}
                    className={`bg-white rounded-3xl shadow-sm border p-4 flex flex-wrap items-center justify-between gap-4 ${
                      salon.isActive ? "border-gray-100" : "border-rose-200 bg-rose-50/20"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-[240px] flex-1">
                      <div className="w-14 h-14 rounded-2xl overflow-hidden bg-gradient-to-br from-teal-100 to-teal-50 flex-shrink-0 flex items-center justify-center">
                        {salon.logoUrl ? (
                          <img src={salon.logoUrl} alt={salon.name} className="w-full h-full object-cover" />
                        ) : salon.gender === "WOMENS" ? (
                          <Sparkles size={22} className="text-rose-500" />
                        ) : (
                          <Scissors size={22} className="text-teal-600" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-black text-gray-900 text-sm truncate">{salon.nameAr || salon.name}</div>
                        <div className="text-xs text-gray-400 mt-0.5 truncate">
                          {salon.city || "—"} • {salon.address || "—"}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className={`badge text-[10px] ${salon.gender === "WOMENS" ? "bg-rose-50 text-rose-600" : "bg-teal-50 text-teal-600"}`}>
                            {salon.gender === "WOMENS" ? "حريمي وتجميل" : "رجالي VIP"}
                          </span>
                          <span className={`badge text-[10px] ${salon.isActive ? "bg-green-50 text-green-700" : "bg-red-100 text-red-700"}`}>
                            {salon.isActive ? "مفعّل بالمنصة" : "معطّل من المايسترو"}
                          </span>
                          <span className="text-[10px] font-mono bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                            @{salon.slug}
                          </span>
                          {salon.partnerAppUrl && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                              <Zap size={10} />
                              <span>مرتبط: {salon.partnerAppUrl.replace(/^https?:\/\//, "")}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {salon.partnerAppUrl && (
                        <button
                          type="button"
                          disabled={syncingTarget === salon.id}
                          onClick={() => handleSyncPartner(salon.id)}
                          className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
                          title="سحب أحدث الخدمات والأسعار والكباتن من التطبيق المرتبط"
                        >
                          <RefreshCw size={12} className={syncingTarget === salon.id ? "animate-spin" : ""} />
                          <span>مزامنة</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleSalonActive(salon)}
                        className={`px-3 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1 cursor-pointer transition ${
                          salon.isActive
                            ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                            : "bg-emerald-600 hover:bg-emerald-700 text-white"
                        }`}
                      >
                        <Power size={13} />
                        <span>{salon.isActive ? "تعطيل" : "تفعيل"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCredSalon(salon)}
                        className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                        title="عرض بيانات الدخول وشاشة الطاقم"
                      >
                        <KeyRound size={13} />
                        <span>بيانات الدخول</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setManagedSalon(salon); setActiveTab("dashboard"); }}
                        className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-teal-700 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink size={12} />
                        <span>إدارة المركز</span>
                      </button>
                      <button onClick={() => { setEditingSalon(salon); setSalonForm(salon); setSalonModal(true); }} className="p-2 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 transition cursor-pointer">
                        <Edit size={14} />
                      </button>
                      <button onClick={() => deleteSalon(salon.id)} className="p-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition cursor-pointer">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── SERVICES TAB (SALON LEVEL) ── */}
          {!loading && activeTab === "services" && activeSalon && (
            <div className="max-w-4xl fade-in space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-black text-gray-900">خدمات وأسعار المركز ({services.length})</h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingService(null);
                    setServiceForm({
                      nameAr: "", name: "", price: "", discountPrice: "", duration: "45",
                      gender: activeSalon.gender === "MENS" ? "MENS" : "WOMENS", description: "",
                    });
                    setServiceModal(true);
                  }}
                  className="btn-teal flex items-center gap-2 px-4 py-2 text-xs font-black"
                >
                  <Plus size={15} />
                  <span>خدمة جديدة</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {services.map((svc) => (
                  <div key={svc.id} className="bg-white rounded-3xl border border-gray-100 p-4 flex items-center justify-between gap-3 shadow-sm">
                    <div>
                      <div className="font-black text-sm text-gray-900">{svc.nameAr || svc.name}</div>
                      <div className="text-xs text-gray-500 mt-0.5">{svc.duration} دقيقة • {svc.price} ج.م</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingService(svc);
                          setServiceForm({
                            nameAr: svc.nameAr || svc.name,
                            name: svc.name,
                            price: String(svc.price),
                            discountPrice: svc.discountPrice ? String(svc.discountPrice) : "",
                            duration: String(svc.duration),
                            gender: svc.gender,
                            description: svc.description || "",
                          });
                          setServiceModal(true);
                        }}
                        className="p-2 rounded-xl bg-blue-50 text-blue-600 cursor-pointer"
                      >
                        <Edit size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteService(svc.id)}
                        className="p-2 rounded-xl bg-red-50 text-red-500 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── APPOINTMENTS TAB ── */}
          {!loading && activeTab === "appointments" && (
            <div className="max-w-4xl fade-in">
              <h2 className="font-black text-gray-900 mb-5">المواعيد ({appointments.length})</h2>
              <div className="space-y-3">
                {appointments.map((apt) => (
                  <div key={apt.id} className="bg-white rounded-3xl shadow-sm border border-gray-100 p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="font-black text-gray-900 text-sm">
                          {apt.customerName}
                          {!activeSalon && apt.salon && (
                            <span className="text-xs text-teal-700 mr-2">({apt.salon.nameAr || apt.salon.name})</span>
                          )}
                        </div>
                        <div className="text-xs text-gray-400 mt-0.5">{apt.customerPhone}</div>
                        <div className="text-xs text-gray-400">{apt.date} • {apt.timeSlot}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-teal-600">{apt.finalPrice} ج</div>
                        <div className="text-[10px] text-gray-400 mt-0.5">{apt.appointmentNo}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`badge text-xs ${statusColor[apt.status] || "bg-gray-100 text-gray-500"}`}>
                        {statusLabel[apt.status] || apt.status}
                      </span>
                      {apt.status !== "DONE" && apt.status !== "CANCELLED" && (
                        <>
                          {apt.status === "PENDING" && (
                            <button onClick={() => handleUpdateAppointment(apt.id, { status: "CONFIRMED" })} className="text-xs px-3 py-1 rounded-xl bg-blue-50 text-blue-600 font-bold hover:bg-blue-100 transition cursor-pointer">
                              تأكيد
                            </button>
                          )}
                          {apt.status === "CONFIRMED" && (
                            <button onClick={() => handleUpdateAppointment(apt.id, { status: "IN_PROGRESS" })} className="text-xs px-3 py-1 rounded-xl bg-purple-50 text-purple-600 font-bold hover:bg-purple-100 transition cursor-pointer">
                              بدأ
                            </button>
                          )}
                          {apt.status === "IN_PROGRESS" && (
                            <button onClick={() => handleUpdateAppointment(apt.id, { status: "DONE", paymentStatus: "PAID", paymentMethod: "CASH" })} className="text-xs px-3 py-1 rounded-xl bg-green-50 text-green-600 font-bold hover:bg-green-100 transition cursor-pointer">
                              ✓ إنهاء وتحصيل
                            </button>
                          )}
                          <button onClick={() => handleUpdateAppointment(apt.id, { status: "CANCELLED" })} className="text-xs px-3 py-1 rounded-xl bg-red-50 text-red-500 font-bold hover:bg-red-100 transition cursor-pointer">
                            إلغاء
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {appointments.length === 0 && (
                  <div className="text-center py-16 text-gray-300">
                    <Calendar size={48} className="mx-auto mb-3" />
                    <p className="font-semibold">لا توجد مواعيد بعد</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TREASURY TAB ── */}
          {!loading && activeTab === "treasury" && (
            <div className="max-w-4xl fade-in space-y-5">
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-green-50 rounded-3xl p-5 border border-green-100">
                  <div className="text-xs text-green-600 font-bold mb-1">إجمالي الوارد</div>
                  <div className="font-black text-2xl text-green-700">{(treasury.totalIn || 0).toFixed(2)} ج</div>
                </div>
                <div className="bg-red-50 rounded-3xl p-5 border border-red-100">
                  <div className="text-xs text-red-500 font-bold mb-1">إجمالي الصادر</div>
                  <div className="font-black text-2xl text-red-600">{(treasury.totalOut || 0).toFixed(2)} ج</div>
                </div>
                <div className="bg-teal-50 rounded-3xl p-5 border border-teal-100">
                  <div className="text-xs text-teal-600 font-bold mb-1">الرصيد الحالي</div>
                  <div className="font-black text-2xl text-teal-700">{(treasury.balance || 0).toFixed(2)} ج</div>
                </div>
              </div>

              <div className="flex justify-end">
                <button onClick={() => setTxModal(true)} className="btn-teal flex items-center gap-2 px-4 py-2 text-sm">
                  <Plus size={16} />
                  <span>حركة جديدة</span>
                </button>
              </div>

              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="divide-y divide-gray-50">
                  {treasury.transactions?.map((tx: any) => (
                    <div key={tx.id} className="flex items-center justify-between p-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${tx.type === "IN" ? "bg-green-100" : "bg-red-100"}`}>
                          {tx.type === "IN" ? <ArrowDown size={16} className="text-green-600" /> : <ArrowUp size={16} className="text-red-500" />}
                        </div>
                        <div>
                          <div className="font-bold text-gray-900 text-sm">{tx.description}</div>
                          <div className="text-xs text-gray-400">{tx.category} • {new Date(tx.createdAt).toLocaleDateString("ar-EG")}</div>
                        </div>
                      </div>
                      <div className={`font-black text-base ${tx.type === "IN" ? "text-green-600" : "text-red-500"}`}>
                        {tx.type === "IN" ? "+" : "-"}{tx.amount.toFixed(2)} ج
                      </div>
                    </div>
                  ))}
                  {(!treasury.transactions || treasury.transactions.length === 0) && (
                    <div className="text-center py-10 text-gray-300 text-sm">لا توجد حركات مالية بعد</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── STAFF & KIOSK ACCOUNTS TAB ── */}
          {!loading && activeTab === "staff" && (
            <div className="max-w-4xl fade-in space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-black text-gray-900">
                    {activeSalon ? `فريق عمل ${activeSalon.nameAr || activeSalon.name}` : "حسابات المنصة والصالونات"} ({users.length})
                  </h2>
                  <p className="text-xs text-gray-500">لكل موظف أفاتار وكود PIN للدخول من شاشة الطاقم الخاصة بالمركز</p>
                </div>
                <div className="flex items-center gap-2">
                  {activeSalon && (
                    <button
                      type="button"
                      onClick={() => openStaffKioskForSalon(activeSalon.slug)}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <KeyRound size={14} />
                      <span>فتح شاشة دخول الطاقم</span>
                    </button>
                  )}
                  {canManageUsers && (
                    <button
                      onClick={() => {
                        setEditingUser(null);
                        setUserForm({
                          username: activeSalon ? `${activeSalon.slug}-sp-${users.length + 1}` : "",
                          password: "123456789",
                          pinCode: "666666",
                          name: "",
                          title: "متخصص تجميل",
                          role: activeSalon ? "SPECIALIST" : "SALON_ADMIN",
                          avatarUrl: AVATAR_PRESETS[(users.length + 1) % AVATAR_PRESETS.length],
                        });
                        setUserModal(true);
                      }}
                      className="btn-teal flex items-center gap-2 px-3.5 py-2 text-xs font-black"
                    >
                      <Plus size={14} />
                      <span>إضافة موظف + PIN</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden divide-y divide-gray-50">
                {users.slice(0, 120).map((u) => (
                  <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl overflow-hidden bg-teal-100 flex items-center justify-center font-black text-sm border border-gray-200 shrink-0">
                        {u.avatarUrl ? <img src={u.avatarUrl} alt="" className="w-full h-full object-cover" /> : u.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-gray-900 text-sm">{u.name}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            normalizeRole(u.role) === "OWNER" ? "bg-amber-100 text-amber-800" :
                            normalizeRole(u.role) === "SALON_ADMIN" ? "bg-teal-100 text-teal-800" :
                            normalizeRole(u.role) === "COORDINATOR" ? "bg-sky-100 text-sky-800" :
                            normalizeRole(u.role) === "CASHIER" ? "bg-emerald-100 text-emerald-800" :
                            "bg-rose-100 text-rose-800"
                          }`}>
                            {getRoleLabelAr(u.role)}
                          </span>
                        </div>
                        <div className="text-xs text-gray-400">
                          @{u.username} • {u.title || getRoleLabelAr(u.role)}
                          {!activeSalon && u.salon && ` • ${u.salon.nameAr || u.salon.name}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {canManageUsers && u.role !== "OWNER" ? (
                        <>
                          <button
                            onClick={() => {
                              setEditingUser(u);
                              setUserForm({
                                username: u.username,
                                password: "",
                                pinCode: "",
                                name: u.name,
                                title: u.title || "",
                                role: u.role,
                                avatarUrl: u.avatarUrl || AVATAR_PRESETS[0],
                              });
                              setUserModal(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-600 text-xs font-bold cursor-pointer"
                          >
                            تعديل / PIN
                          </button>
                          <button
                            onClick={() => toggleUserActive(u.id, u.isActive, u.name)}
                            className={`text-xs px-3 py-1.5 rounded-xl font-bold cursor-pointer transition ${
                              u.isActive ? "bg-amber-50 text-amber-700 hover:bg-amber-100" : "bg-green-50 text-green-600 hover:bg-green-100"
                            }`}
                          >
                            {u.isActive ? "تعطيل" : "تفعيل"}
                          </button>
                          <button
                            onClick={() => deleteUserAccount(u.id, u.name)}
                            className="p-1.5 rounded-xl bg-red-50 text-red-500 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      ) : (
                        <span className="badge bg-amber-50 text-amber-600 text-xs">👑 المالك الرئيسي</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── SETTINGS & SECURITY UPDATE TAB ── */}
          {!loading && activeTab === "settings" && (
            <div className="max-w-2xl fade-in space-y-5">
              <h2 className="font-black text-gray-900">إعدادات الحساب وتغيير كلمة المرور والـ PIN</h2>

              {/* Personal Profile, Avatar, Password & PIN */}
              <form onSubmit={handleSelfProfileSave} className="bg-white rounded-3xl shadow-sm border border-gray-100 p-5 space-y-4">
                <h3 className="font-black text-gray-900 text-sm border-b border-gray-100 pb-3">
                  حسابي الشخصي والأمان (@{currentUser.username})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1">الاسم الظاهر</label>
                    <input className="inp" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} required />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1">المسمى الوظيفي</label>
                    <input className="inp" value={profileForm.title} onChange={(e) => setProfileForm({ ...profileForm, title: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1">كلمة مرور جديدة (اتركها فارغة بدون تغيير)</label>
                    <input className="inp" type="text" placeholder="كلمة المرور الجديدة" value={profileForm.password} onChange={(e) => setProfileForm({ ...profileForm, password: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1">كود PIN جديد (4-6 أرقام)</label>
                    <input className="inp" type="text" maxLength={8} placeholder="PIN جديد" value={profileForm.pinCode} onChange={(e) => setProfileForm({ ...profileForm, pinCode: e.target.value.replace(/\D/g, "") })} />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-2">اختر أفاتار أو ارفع صورتك</label>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    {AVATAR_PRESETS.map((av, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setProfileForm({ ...profileForm, avatarUrl: av })}
                        className={`w-12 h-12 rounded-2xl overflow-hidden border-2 cursor-pointer transition ${
                          profileForm.avatarUrl === av ? "border-teal-600 scale-105 shadow" : "border-gray-200"
                        }`}
                      >
                        <img src={av} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                  <ImageUploader value={profileForm.avatarUrl} onChange={(url) => setProfileForm({ ...profileForm, avatarUrl: url })} />
                </div>

                <button type="submit" disabled={profileSaving} className="btn-teal px-6 py-3 text-xs font-black">
                  {profileSaving ? "جاري الحفظ..." : "حفظ بيانات الحساب وكود الـ PIN ✓"}
                </button>
              </form>

              {isOwner && !activeSalon && (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-5 space-y-4">
                  <h3 className="font-black text-gray-900 text-sm border-b border-gray-100 pb-3">إعدادات اللاندينج بيدج العامة</h3>
                  <SettingField label="العنوان الرئيسي للصفحة" settingKey="hero_tagline" defaultValue="بعد الصالون، المراية أول ما تبص فيها — تجربة صالون على أصابعك" />
                  <SettingField label="عدد الصالونات (للعرض)" settingKey="stat_salons" defaultValue={`${salons.filter((s) => s.isActive).length}+ مركز`} />
                  <SettingField label="عدد الحجوزات الشهرية (للعرض)" settingKey="stat_bookings" defaultValue="1,420+" />
                  <SettingField label="متوسط التقييم (للعرض)" settingKey="stat_rating" defaultValue="4.96 ⭐" />
                </div>
              )}

              <div className="bg-gradient-to-br from-teal-600 to-teal-500 rounded-3xl p-5 text-white">
                <div className="font-black text-sm mb-1">مراية | Meraya SaaS Platform</div>
                <div className="text-teal-100 text-xs">تطوير شركة أوركا للحلول البرمجية (Orca Tech) 🐬 • 01018671000</div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ── CREDENTIALS MODAL (MAESTRO) ── */}
      {credSalon && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-black text-gray-900 text-sm">🔑 بيانات الدخول الموحدة — {credSalon.nameAr || credSalon.name}</h3>
              <button onClick={() => setCredSalon(null)} className="p-1.5 rounded-xl bg-gray-100 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-teal-50 border border-teal-200 space-y-1">
                <div className="font-black text-teal-900">1) دخول أدمن المركز الكامل (`/admin`):</div>
                <div>اسم المستخدم: <strong className="font-mono">{credSalon.slug}</strong></div>
                <div>كلمة المرور: <strong className="font-mono">123456789</strong></div>
                <div>كود الأمان (PIN): <strong className="font-mono">157230</strong></div>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
                <div className="font-black text-amber-900">2) حسابات الطاقم الموحدة (PIN على شاشة الطاقم):</div>
                <div>الرابط المباشر: <strong className="font-mono" dir="ltr">/salon/{credSalon.slug}/staff</strong></div>
                <div className="grid grid-cols-1 gap-1 pt-1 text-[11px]">
                  <div>• منسق الحجز (<strong className="font-mono">{credSalon.slug}-coord</strong>): PIN <strong className="font-mono">111111</strong></div>
                  <div>• كاشير POS (<strong className="font-mono">{credSalon.slug}-pos</strong>): PIN <strong className="font-mono">222222</strong></div>
                  <div>• متخصص 1..3 (<strong className="font-mono">{credSalon.slug}-sp1 / sp2 / sp3</strong>): PINs <strong className="font-mono">333333 • 444444 • 555555</strong></div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openStaffKioskForSalon(credSalon.slug)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white font-black cursor-pointer"
                >
                  فتح شاشة الطاقم الآن ↗
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      `${credSalon.nameAr || credSalon.name}\nرابط الإدارة: ${window.location.origin}/admin\nالأدمن: ${credSalon.slug} / 123456789 / PIN: 157230\nشاشة الطاقم: ${window.location.origin}/salon/${credSalon.slug}/staff\nمنسق: 111111 | كاشير: 222222 | متخصصين: 333333, 444444, 555555`
                    );
                    notify("تم نسخ بيانات المركز للحافظة");
                  }}
                  className="px-4 py-2.5 rounded-xl bg-teal-50 text-teal-700 font-black inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy size={13} />
                  <span>نسخ</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SALON MODAL ── */}
      {salonModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h3 className="font-black text-gray-900">{editingSalon ? "تعديل صالون / مركز" : "إضافة مركز جديد"}</h3>
              <button onClick={() => setSalonModal(false)} className="p-2 rounded-xl hover:bg-gray-100 transition cursor-pointer">
                <X size={18} className="text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSaveSalon} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-700 font-semibold text-xs mb-1.5">الاسم بالعربي *</label>
                  <input className="inp" type="text" value={salonForm.nameAr || ""} onChange={(e) => setSalonForm({ ...salonForm, nameAr: e.target.value })} required />
                </div>
                <div>
                  <label className="block text-gray-700 font-semibold text-xs mb-1.5">الاسم بالإنجليزي *</label>
                  <input className="inp" type="text" value={salonForm.name || ""} onChange={(e) => setSalonForm({ ...salonForm, name: e.target.value, slug: editingSalon ? salonForm.slug : e.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^\w-]/g, "") })} required />
                </div>
                <div>
                  <label className="block text-gray-700 font-semibold text-xs mb-1.5">التصنيف *</label>
                  <select className="inp" value={salonForm.gender} onChange={(e) => setSalonForm({ ...salonForm, gender: e.target.value })}>
                    <option value="WOMENS">حريمي وتجميل</option>
                    <option value="MENS">رجالي فقط</option>
                    <option value="BOTH">رجالي وحريمي</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-700 font-semibold text-xs mb-1.5">المنطقة / المدينة</label>
                  <input className="inp" type="text" value={salonForm.city || ""} onChange={(e) => setSalonForm({ ...salonForm, city: e.target.value })} placeholder="الشيخ زايد / 6 أكتوبر" />
                </div>
                <div>
                  <label className="block text-gray-700 font-semibold text-xs mb-1.5">التخصص الفرعي</label>
                  <input className="inp" type="text" value={salonForm.subCategory || ""} onChange={(e) => setSalonForm({ ...salonForm, subCategory: e.target.value })} placeholder="صالون شعر وتجميل" />
                </div>
                <div>
                  <label className="block text-gray-700 font-semibold text-xs mb-1.5">رقم التليفون</label>
                  <input className="inp" type="tel" value={salonForm.phone || ""} onChange={(e) => setSalonForm({ ...salonForm, phone: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <label className="block text-gray-700 font-semibold text-xs mb-1.5">العنوان</label>
                  <input className="inp" type="text" value={salonForm.address || ""} onChange={(e) => setSalonForm({ ...salonForm, address: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <label className="block text-gray-700 font-semibold text-xs mb-1.5">وصف المركز</label>
                  <textarea className="inp resize-none" rows={2} value={salonForm.description || ""} onChange={(e) => setSalonForm({ ...salonForm, description: e.target.value })} />
                </div>
                <div className="col-span-2 p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
                  <div className="text-xs font-black text-emerald-800 flex items-center gap-1.5">
                    <Zap size={13} />
                    <span>ربط التطبيق الرسمي للمركز (Live Sync &amp; Booking Bridge)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="col-span-2">
                      <label className="block text-gray-700 font-semibold text-[11px] mb-1">رابط التطبيق الرسمي (partnerAppUrl / websiteUrl)</label>
                      <input
                        className="inp font-mono text-xs"
                        type="url"
                        dir="ltr"
                        placeholder="https://waleedaljezery.vercel.app"
                        value={salonForm.partnerAppUrl || salonForm.websiteUrl || ""}
                        onChange={(e) =>
                          setSalonForm({ ...salonForm, partnerAppUrl: e.target.value, websiteUrl: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-gray-700 font-semibold text-[11px] mb-1">معرّف الفرع (partnerBranchId)</label>
                      <input
                        className="inp font-mono text-xs"
                        type="text"
                        dir="ltr"
                        placeholder="br_..."
                        value={salonForm.partnerBranchId || ""}
                        onChange={(e) => setSalonForm({ ...salonForm, partnerBranchId: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-gray-700 font-semibold text-[11px] mb-1">كود الفرع (partnerBranchCode)</label>
                      <input
                        className="inp font-mono text-xs"
                        type="text"
                        dir="ltr"
                        placeholder="BR-MALL-ARAB"
                        value={salonForm.partnerBranchCode || ""}
                        onChange={(e) => setSalonForm({ ...salonForm, partnerBranchCode: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="col-span-2">
                  <ImageUploader label="لوجو المركز" value={salonForm.logoUrl || ""} onChange={(url) => setSalonForm({ ...salonForm, logoUrl: url })} />
                </div>
                <div className="col-span-2">
                  <ImageUploader label="صورة الغلاف" value={salonForm.coverUrl || ""} onChange={(url) => setSalonForm({ ...salonForm, coverUrl: url })} />
                </div>
              </div>
              <button type="submit" className="w-full py-3.5 btn-teal text-sm">
                {editingSalon ? "حفظ التعديلات" : "إضافة المركز وإنشاء حساباته"} ✓
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── SERVICE MODAL ── */}
      {serviceModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-black text-gray-900">{editingService ? "تعديل خدمة" : "إضافة خدمة للمركز"}</h3>
              <button onClick={() => setServiceModal(false)} className="p-1.5 rounded-xl bg-gray-100 cursor-pointer"><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveService} className="space-y-3 text-xs">
              <input required className="inp" placeholder="اسم الخدمة بالعربي *" value={serviceForm.nameAr} onChange={(e) => setServiceForm({ ...serviceForm, nameAr: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input required type="number" className="inp" placeholder="السعر (ج.م) *" value={serviceForm.price} onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })} />
                <input required type="number" className="inp" placeholder="المدة (دقيقة)" value={serviceForm.duration} onChange={(e) => setServiceForm({ ...serviceForm, duration: e.target.value })} />
              </div>
              <button type="submit" className="w-full py-3 btn-teal text-xs font-black">حفظ الخدمة ✓</button>
            </form>
          </div>
        </div>
      )}

      {/* ── TX MODAL ── */}
      {txModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h3 className="font-black text-gray-900">حركة خزينة جديدة</h3>
              <button onClick={() => setTxModal(false)} className="p-2 rounded-xl hover:bg-gray-100 transition cursor-pointer"><X size={18} className="text-gray-400" /></button>
            </div>
            <form onSubmit={handleAddTx} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setTxForm({ ...txForm, type: "IN" })} className={`py-2.5 rounded-xl font-bold text-sm border transition ${txForm.type === "IN" ? "bg-green-500 text-white border-green-500" : "border-gray-200 text-gray-500"}`}>
                  ⬇ وارد
                </button>
                <button type="button" onClick={() => setTxForm({ ...txForm, type: "OUT" })} className={`py-2.5 rounded-xl font-bold text-sm border transition ${txForm.type === "OUT" ? "bg-red-500 text-white border-red-500" : "border-gray-200 text-gray-500"}`}>
                  ⬆ صادر
                </button>
              </div>
              <input className="inp" type="number" step="0.01" value={txForm.amount} onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })} placeholder="المبلغ (ج) *" required />
              <input className="inp" type="text" value={txForm.description} onChange={(e) => setTxForm({ ...txForm, description: e.target.value })} placeholder="البيان *" required />
              <select className="inp" value={txForm.category} onChange={(e) => setTxForm({ ...txForm, category: e.target.value })}>
                <option value="APPOINTMENT">حجز موعد</option>
                <option value="SALARY">مرتبات</option>
                <option value="EXPENSE">مصروفات</option>
                <option value="OTHER">أخرى</option>
              </select>
              <button type="submit" className="w-full py-3.5 btn-teal text-sm">تسجيل الحركة</button>
            </form>
          </div>
        </div>
      )}

      {/* ── USER / STAFF KIOSK MODAL ── */}
      {userModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h3 className="font-black text-gray-900">{editingUser ? "تعديل بيانات الموظف والـ PIN" : "إضافة موظف لشاشة الدخول"}</h3>
              <button onClick={() => setUserModal(false)} className="p-2 rounded-xl hover:bg-gray-100 transition cursor-pointer"><X size={18} className="text-gray-400" /></button>
            </div>
            <form onSubmit={handleSaveUser} className="p-5 space-y-3 text-xs">
              <input className="inp" placeholder="الاسم الظاهر على الكارت *" value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} required />
              <input className="inp" placeholder="المسمى الوظيفي (مثال: كوافيرة / استقبال)" value={userForm.title} onChange={(e) => setUserForm({ ...userForm, title: e.target.value })} />
              {!editingUser && (
                <input className="inp" placeholder="اسم المستخدم *" value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} required />
              )}
              <div className="grid grid-cols-2 gap-2">
                <input className="inp" placeholder={editingUser ? "كلمة مرور جديدة (اختياري)" : "كلمة المرور *"} value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} required={!editingUser} />
                <input className="inp tracking-widest" maxLength={8} placeholder={editingUser ? "PIN جديد (اختياري)" : "كود الـ PIN *"} value={userForm.pinCode} onChange={(e) => setUserForm({ ...userForm, pinCode: e.target.value.replace(/\D/g, "") })} required={!editingUser} />
              </div>
              <select className="inp" value={normalizeRole(userForm.role)} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
                <option value="SPECIALIST">متخصص / أخصائي كرسي (شاشة المتخصص)</option>
                <option value="COORDINATOR">منسق الحجز والطاقم (شاشة المنسق)</option>
                <option value="CASHIER">كاشير ونقطة البيع (شاشة POS)</option>
                <option value="SALON_ADMIN">أدمن مركز (صلاحية إدارة كاملة للمركز)</option>
              </select>
              <div>
                <div className="font-bold text-gray-600 mb-1.5">أفاتار الموظف على شاشة الـ PIN:</div>
                <div className="flex flex-wrap gap-2 mb-2">
                  {AVATAR_PRESETS.map((av, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setUserForm({ ...userForm, avatarUrl: av })}
                      className={`w-11 h-11 rounded-xl overflow-hidden border-2 cursor-pointer ${
                        userForm.avatarUrl === av ? "border-teal-600 scale-105" : "border-gray-200"
                      }`}
                    >
                      <img src={av} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <ImageUploader value={userForm.avatarUrl} onChange={(url) => setUserForm({ ...userForm, avatarUrl: url })} />
              </div>
              <button type="submit" className="w-full py-3.5 btn-teal text-sm">
                {editingUser ? "حفظ التعديل ✓" : "إضافة لشاشة الطاقم ✓"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function SettingField({ label, settingKey, defaultValue }: { label: string; settingKey: string; defaultValue: string }) {
  const [value, setValue] = useState(defaultValue);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    await fetch("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: settingKey, value }) });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div>
      <label className="block text-gray-700 font-semibold text-xs mb-1.5">{label}</label>
      <div className="flex gap-2">
        <input className="inp flex-1" type="text" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
        <button type="button" onClick={handleSave} className={`px-4 py-2.5 rounded-xl font-bold text-xs transition ${saved ? "bg-green-500 text-white" : "bg-teal-50 text-teal-700 hover:bg-teal-100"}`}>
          {saved ? <CheckCircle size={14} /> : "حفظ"}
        </button>
      </div>
    </div>
  );
}
