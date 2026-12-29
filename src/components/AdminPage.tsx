import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  TicketPercent,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  COUPON_TASK_LABELS,
  DEFAULT_WALLET_CONFIG,
  formatCouponTaskSummary,
  formatMad,
} from '../types/coupons';
import type {
  CouponInput,
  CouponTaskType,
  RewardCoupon,
  WalletRewardConfig,
} from '../types/coupons';
import MofitLogo from './MofitLogo';

interface AdminPageProps {
  onNavigateHome: () => void;
}

interface AdminStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'setup_needed';
  persistent: boolean;
}

const EMPTY_FORM: CouponInput = {
  code: '',
  discountLabel: '10 دراهم',
  taskType: 'reach_mad_10',
  taskValue: 10,
  rewardTitle: '',
  rewardDescription: '',
  isActive: true,
};

function generateRandomCouponCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `MOFIT-${suffix}`;
}

export default function AdminPage({ onNavigateHome }: AdminPageProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string>('');

  // Login / First-run setup form fields
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Coupon management state
  const [coupons, setCoupons] = useState<RewardCoupon[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [form, setForm] = useState<CouponInput>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 12-week Moroccan Dirham wallet configuration
  const [walletConfig, setWalletConfig] = useState<WalletRewardConfig>(
    DEFAULT_WALLET_CONFIG
  );
  const [walletSaving, setWalletSaving] = useState(false);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/admin/status');
      const data = await res.json();
      if (res.ok) {
        setAdminStatus(data as AdminStatus);
      } else {
        setAuthError(data?.error || 'تعذّر الاتصال بخادم لوحة الأدمن.');
      }
    } catch {
      setAuthError('تعذّر الاتصال بالخادم. تحقق من تشغيل الخادم ثم أعد المحاولة.');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const loadCoupons = useCallback(async (token: string) => {
    setCouponsLoading(true);
    try {
      const res = await fetch('/api/admin/coupons', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.status === 401) {
        setAuthToken(null);
        setAuthError('انتهت جلسة الدخول. يرجى تسجيل الدخول من جديد.');
        return;
      }
      if (!res.ok) {
        throw new Error(data?.error || 'تعذّر جلب الكوبونات.');
      }
      setCoupons(Array.isArray(data.coupons) ? data.coupons : []);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر تحميل الكوبونات.',
      });
    } finally {
      setCouponsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      void loadCoupons(authToken);
      fetch('/api/rewards/config')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.config) {
            setWalletConfig(data.config as WalletRewardConfig);
          }
        })
        .catch(() => {
          // Keep defaults silently
        });
    }
  }, [authToken, loadCoupons]);

  const handleSaveWalletConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setWalletSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/rewards-config', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(walletConfig),
      });
      const data = await res.json();
      if (res.status === 401) {
        setAuthToken(null);
        setAuthError('انتهت جلسة الدخول. يرجى تسجيل الدخول من جديد.');
        return;
      }
      if (!res.ok) {
        throw new Error(data?.error || 'تعذّر حفظ إعدادات الرصيد.');
      }
      setWalletConfig(data.config as WalletRewardConfig);
      setBanner({
        type: 'success',
        text: `تم حفظ تقسيم الرصيد بنجاح (الإجمالي: ${formatMad(
          (data.config as WalletRewardConfig).totalCapMad
        )} درهم خلال 12 أسبوعاً).`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حفظ إعدادات الرصيد.',
      });
    } finally {
      setWalletSaving(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmedUser = usernameInput.trim();
    if (trimmedUser.length < 3) {
      setAuthError('يجب أن يكون اسم المستخدم 3 أحرف على الأقل.');
      return;
    }
    if (passwordInput.length < 8) {
      setAuthError('يجب أن تكون كلمة السر 8 أحرف على الأقل.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('كلمتا السر غير متطابقتين.');
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: trimmedUser,
          password: passwordInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'تعذّر إنشاء حساب الأدمن.');
      }
      setAdminUsername(String(data.username || trimmedUser));
      setAuthToken(String(data.token));
      setPasswordInput('');
      setConfirmPasswordInput('');
      setAdminStatus((prev) =>
        prev
          ? { ...prev, configured: true, source: 'claimed' }
          : { configured: true, source: 'claimed', persistent: false }
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذّر إنشاء الحساب.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!usernameInput.trim() || !passwordInput) {
      setAuthError('أدخل اسم المستخدم وكلمة السر.');
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameInput.trim(),
          password: passwordInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'بيانات الدخول غير صحيحة.');
      }
      setAdminUsername(String(data.username || usernameInput.trim()));
      setAuthToken(String(data.token));
      setPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذّر تسجيل الدخول.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } catch {
        // Clear local state regardless
      }
    }
    setAuthToken(null);
    setAdminUsername('');
    setCoupons([]);
    setForm(EMPTY_FORM);
    setEditingId(null);
    setBanner(null);
  };

  const handleTaskTypeChange = (taskType: CouponTaskType) => {
    setForm((prev) => ({
      ...prev,
      taskType,
      taskValue:
        taskType === 'reach_mad_10'
          ? 10
          : taskType === 'reach_mad_20'
          ? 20
          : taskType === 'complete_sessions'
          ? prev.taskValue && prev.taskValue >= 1 && prev.taskValue <= 100
            ? prev.taskValue
            : 6
          : taskType === 'reach_month_pct'
          ? prev.taskValue && prev.taskValue >= 10 && prev.taskValue <= 100
            ? prev.taskValue
            : 75
          : null,
    }));
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setBanner(null);

    const payload: CouponInput = {
      ...form,
      code: form.code.trim().toUpperCase().replace(/\s+/g, ''),
      discountLabel: form.discountLabel.trim(),
      rewardTitle: form.rewardTitle.trim(),
      rewardDescription: form.rewardDescription.trim(),
    };

    setSaving(true);
    try {
      const url = editingId
        ? `/api/admin/coupons/${encodeURIComponent(editingId)}`
        : '/api/admin/coupons';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 401) {
        setAuthToken(null);
        setAuthError('انتهت جلسة الدخول. يرجى تسجيل الدخول من جديد.');
        return;
      }
      if (!res.ok) {
        throw new Error(data?.error || 'تعذّر حفظ الكوبون.');
      }

      const saved = data.coupon as RewardCoupon;
      if (editingId) {
        setCoupons((prev) => prev.map((c) => (c.id === editingId ? saved : c)));
        setBanner({ type: 'success', text: `تم تحديث الكوبون ${saved.code} بنجاح.` });
      } else {
        setCoupons((prev) => [saved, ...prev]);
        setBanner({ type: 'success', text: `تم إنشاء الكوبون ${saved.code} وتفعيله في النظام.` });
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء الحفظ.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (coupon: RewardCoupon) => {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code,
      discountLabel: coupon.discountLabel,
      taskType: coupon.taskType,
      taskValue: coupon.taskValue,
      rewardTitle: coupon.rewardTitle,
      rewardDescription: coupon.rewardDescription,
      isActive: coupon.isActive,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleActive = async (coupon: RewardCoupon) => {
    if (!authToken) return;
    setBusyId(coupon.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/coupons/${encodeURIComponent(coupon.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'تعذّر تغيير حالة الكوبون.');
      const updated = data.coupon as RewardCoupon;
      setCoupons((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر تحديث الحالة.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!authToken) return;
    setBusyId(id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/coupons/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'تعذّر حذف الكوبون.');
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
      setConfirmDeleteId(null);
      setBanner({ type: 'success', text: 'تم حذف الكوبون.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر الحذف.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyCode = async (coupon: RewardCoupon) => {
    try {
      await navigator.clipboard.writeText(coupon.code);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = coupon.code;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    setCopiedId(coupon.id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const activeCount = coupons.filter((c) => c.isActive).length;

  // Loading state before checking setup/login mode
  if (statusLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-6 text-white">
        <MofitLogo variant="dark" size="lg" />
        <Loader2 className="mt-6 h-6 w-6 animate-spin text-green-400" />
      </div>
    );
  }

  // Standalone Auth Gate (First-Run Setup or Username + Password Login)
  if (!authToken) {
    const isSetup = adminStatus?.source === 'setup_needed';

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-10 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-1/2 top-0 h-80 w-80 -translate-x-1/2 rounded-full bg-green-500/15 blur-[120px]"
        />

        <div className="relative z-10 w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center">
            <MofitLogo variant="dark" size="md" />
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-bold text-green-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>لوحة الإدارة المستقلة</span>
            </div>
            <h1 className="font-display mt-3 text-2xl font-black text-white">
              {isSetup ? 'إعداد حساب الأدمن لأول مرة' : 'تسجيل دخول الأدمن'}
            </h1>
            <p className="mt-1.5 text-xs leading-6 text-slate-400">
              {isSetup
                ? 'اختر اسم مستخدم وكلمة سر قوية لحماية صفحة إدارة الكوبونات والمهام.'
                : 'أدخل اسم المستخدم وكلمة السر للوصول إلى إدارة الكوبونات والمهام.'}
            </p>
          </div>

          <form
            onSubmit={isSetup ? handleSetupSubmit : handleLoginSubmit}
            className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl"
          >
            {authError && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-bold text-red-200"
              >
                {authError}
              </div>
            )}

            <div>
              <label
                htmlFor="admin-username"
                className="mb-1.5 block text-xs font-bold text-slate-300"
              >
                اسم المستخدم
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="مثال: mofit_admin"
                className="h-12 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-xs font-bold text-slate-300"
              >
                كلمة السر
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSetup ? 'new-password' : 'current-password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={isSetup ? '8 أحرف على الأقل' : 'أدخل كلمة السر'}
                  className="h-12 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 pl-11 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                  className="absolute left-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="mb-1.5 block text-xs font-bold text-slate-300"
                >
                  تأكيد كلمة السر
                </label>
                <input
                  id="admin-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="أعد كتابة كلمة السر"
                  className="h-12 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-b-4 border-green-700 bg-green-500 text-sm font-black text-slate-950 shadow-lg shadow-green-500/25 transition-all hover:bg-green-400 active:translate-y-[2px] active:border-b-2 disabled:opacity-60"
            >
              {authLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>{isSetup ? 'حفظ والدخول للوحة الأدمن' : 'دخول إلى لوحة الأدمن'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={onNavigateHome}
            className="mx-auto mt-5 flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-400 transition-colors hover:text-green-400"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة إلى الصفحة الرئيسية</span>
          </button>
        </div>
      </div>
    );
  }

  // Authenticated Admin Coupon & Task Dashboard
  return (
    <div className="min-h-screen bg-slate-100 text-slate-950">
      {/* Top Dark Admin Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <MofitLogo variant="dark" size="md" />
            <div className="hidden h-6 w-px bg-slate-800 sm:block" />
            <div className="min-w-0">
              <h1 className="truncate font-display text-sm font-black text-white sm:text-base">
                لوحة إدارة الكوبونات والمهام
              </h1>
              <p className="truncate text-[11px] text-slate-400">
                مرحباً {adminUsername}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 transition-colors hover:border-green-500/60 hover:text-white"
            >
              <ArrowRight className="h-4 w-4" />
              <span className="hidden sm:inline">الموقع الرئيسي</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 text-xs font-bold text-red-300 transition-colors hover:bg-red-500/20"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Inline notice if running without persistent Supabase service role key */}
        {adminStatus && !adminStatus.persistent && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold leading-6 text-amber-900">
            تنبيه: التخزين يعمل حالياً في ذاكرة الخادم المؤقتة. لحفظ الكوبونات وبيانات الأدمن بشكل دائم في قاعدة البيانات، أضف <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">SUPABASE_SERVICE_ROLE_KEY</code> ونفّذ تحديث <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">supabase_setup.sql</code>.
          </div>
        )}

        {/* Inline status banner */}
        {banner && (
          <div
            role={banner.type === 'error' ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-bold sm:text-sm ${
              banner.type === 'error'
                ? 'border-red-300 bg-red-50 text-red-900'
                : 'border-green-300 bg-green-50 text-green-900'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="إغلاق الرسالة"
              className="cursor-pointer rounded-lg p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Quick stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-bold text-slate-500">إجمالي الكوبونات</p>
            <p className="font-mono mt-1 text-2xl font-black text-slate-950 tabular-nums">
              {coupons.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-bold text-slate-500">الكوبونات المفعّلة</p>
            <p className="font-mono mt-1 text-2xl font-black text-green-600 tabular-nums">
              {activeCount}
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:col-span-1">
            <p className="text-xs font-bold text-slate-500">المتوقفة مؤقتاً</p>
            <p className="font-mono mt-1 text-2xl font-black text-slate-500 tabular-nums">
              {Math.max(0, coupons.length - activeCount)}
            </p>
          </div>
        </div>

        {/* 12-week Moroccan Dirham Wallet Settings */}
        <form
          onSubmit={handleSaveWalletConfig}
          className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-700">
                <Wallet className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-black text-slate-950">
                  تقسيم رصيد النقاط بالدرهم المغربي (3 أشهر / 12 أسبوعاً)
                </h2>
                <p className="text-xs text-slate-500">
                  بداية سريعة + تدرّج ثابت + ختام قوي يظهر داخل صفحة كل متدرب.
                </p>
              </div>
            </div>

            <div className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-slate-950 px-4 py-2 text-white">
              <span className="text-[11px] font-bold text-slate-400">
                المجموع الكلي:
              </span>
              <span className="font-mono text-lg font-black text-green-400 tabular-nums">
                {formatMad(
                  walletConfig.firstWeekMad +
                    walletConfig.middleWeekMad * 10 +
                    walletConfig.finalWeekMad
                )}{' '}
                درهم
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="wallet-w1"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                الأسبوع 1 (درهم)
              </label>
              <input
                id="wallet-w1"
                type="number"
                step="0.5"
                min={0}
                max={500}
                value={walletConfig.firstWeekMad}
                onChange={(e) =>
                  setWalletConfig((prev) => ({
                    ...prev,
                    firstWeekMad: Number(e.target.value) || 0,
                  }))
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-center font-mono text-sm font-black text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="wallet-mid"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                أسابيع 2–11 (لكل أسبوع)
              </label>
              <input
                id="wallet-mid"
                type="number"
                step="0.5"
                min={0}
                max={500}
                value={walletConfig.middleWeekMad}
                onChange={(e) =>
                  setWalletConfig((prev) => ({
                    ...prev,
                    middleWeekMad: Number(e.target.value) || 0,
                  }))
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-center font-mono text-sm font-black text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="wallet-w12"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                الأسبوع 12 (ختام)
              </label>
              <input
                id="wallet-w12"
                type="number"
                step="0.5"
                min={0}
                max={500}
                value={walletConfig.finalWeekMad}
                onChange={(e) =>
                  setWalletConfig((prev) => ({
                    ...prev,
                    finalWeekMad: Number(e.target.value) || 0,
                  }))
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-center font-mono text-sm font-black text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="wallet-pts"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                النقاط لكل 1 درهم
              </label>
              <input
                id="wallet-pts"
                type="number"
                step="1"
                min={1}
                max={100}
                value={walletConfig.pointsPerMad}
                onChange={(e) =>
                  setWalletConfig((prev) => ({
                    ...prev,
                    pointsPerMad: Number(e.target.value) || 1,
                  }))
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-center font-mono text-sm font-black text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="wallet-min-order"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                الحد الأدنى للطلب (د.م)
              </label>
              <input
                id="wallet-min-order"
                type="number"
                step="10"
                min={0}
                max={50000}
                value={walletConfig.minOrderMad}
                onChange={(e) =>
                  setWalletConfig((prev) => ({
                    ...prev,
                    minOrderMad: Number(e.target.value) || 0,
                  }))
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-center font-mono text-sm font-black text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="wallet-note"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                شرط الاستخدام الظاهر تحت الرصيد
              </label>
              <input
                id="wallet-note"
                type="text"
                value={walletConfig.storeNote}
                onChange={(e) =>
                  setWalletConfig((prev) => ({
                    ...prev,
                    storeNote: e.target.value,
                  }))
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-xs font-semibold text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none sm:text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={walletSaving}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-green-700 bg-green-500 px-5 text-xs font-black text-slate-950 shadow-sm transition-all hover:bg-green-400 active:translate-y-[2px] active:border-b-2 disabled:opacity-60"
            >
              {walletSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>حفظ إعدادات الرصيد</span>
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Create / Edit Coupon & Task Form (5 cols) */}
          <form
            onSubmit={handleSaveCoupon}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-500/15 text-green-600">
                  {editingId ? <Pencil className="h-4 w-4" /> : <Plus className="h-5 w-5" />}
                </span>
                <h2 className="font-display text-lg font-black text-slate-950">
                  {editingId ? 'تعديل الكوبون والمهمة' : 'إنشاء كوبون ومهمة جديدة'}
                </h2>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                  className="cursor-pointer text-xs font-bold text-slate-500 hover:text-slate-900"
                >
                  إلغاء
                </button>
              )}
            </div>

            {/* Coupon Code */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="coupon-code"
                  className="text-xs font-bold text-slate-700"
                >
                  كود الكوبون
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      code: generateRandomCouponCode(),
                    }))
                  }
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-green-600 hover:text-green-700"
                >
                  <Sparkles className="h-3 w-3" />
                  توليد تلقائي
                </button>
              </div>
              <input
                id="coupon-code"
                type="text"
                dir="ltr"
                value={form.code}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    code: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="MOFIT15"
                className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-center font-mono text-base font-black tracking-widest text-slate-950 uppercase placeholder:text-slate-400 focus:border-green-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-500/20"
              />
            </div>

            {/* Discount Label */}
            <div>
              <label
                htmlFor="coupon-discount"
                className="mb-1.5 block text-xs font-bold text-slate-700"
              >
                قيمة أو وصف الخصم
              </label>
              <input
                id="coupon-discount"
                type="text"
                value={form.discountLabel}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, discountLabel: e.target.value }))
                }
                placeholder="مثال: خصم 15% أو توصيل مجاني"
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-500/20"
              />
            </div>

            {/* Task Type */}
            <div>
              <label
                htmlFor="coupon-task-type"
                className="mb-1.5 block text-xs font-bold text-slate-700"
              >
                طبيعة المهمة المطلوبة لفتح الكوبون
              </label>
              <select
                id="coupon-task-type"
                value={form.taskType}
                onChange={(e) =>
                  handleTaskTypeChange(e.target.value as CouponTaskType)
                }
                className="h-11 w-full cursor-pointer rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-500/20"
              >
                {(Object.keys(COUPON_TASK_LABELS) as CouponTaskType[]).map(
                  (type) => (
                    <option key={type} value={type}>
                      {COUPON_TASK_LABELS[type]}
                    </option>
                  )
                )}
              </select>
            </div>

            {/* Conditional Task Threshold */}
            {form.taskType === 'complete_sessions' && (
              <div>
                <label
                  htmlFor="coupon-task-value"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  عدد الحصص المطلوبة
                </label>
                <input
                  id="coupon-task-value"
                  type="number"
                  min={1}
                  max={100}
                  value={form.taskValue ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      taskValue: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                  placeholder="مثال: 6"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-sm font-bold text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-500/20"
                />
              </div>
            )}

            {form.taskType === 'reach_month_pct' && (
              <div>
                <label
                  htmlFor="coupon-task-pct"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  النسبة المطلوبة من الشهر (%)
                </label>
                <input
                  id="coupon-task-pct"
                  type="number"
                  min={10}
                  max={100}
                  value={form.taskValue ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      taskValue: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                  placeholder="مثال: 75"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-sm font-bold text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-500/20"
                />
              </div>
            )}

            {/* Reward Title */}
            <div>
              <label
                htmlFor="coupon-title"
                className="mb-1.5 block text-xs font-bold text-slate-700"
              >
                عنوان الهدية / المكافأة
              </label>
              <input
                id="coupon-title"
                type="text"
                value={form.rewardTitle}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, rewardTitle: e.target.value }))
                }
                placeholder="مثال: هدية إنجاز الأسبوع الأول"
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-500/20"
              />
            </div>

            {/* Reward Description */}
            <div>
              <label
                htmlFor="coupon-desc"
                className="mb-1.5 block text-xs font-bold text-slate-700"
              >
                تفاصيل المهمة أو رسالة التهنئة للمستخدم
              </label>
              <textarea
                id="coupon-desc"
                rows={3}
                value={form.rewardDescription}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    rewardDescription: e.target.value,
                  }))
                }
                placeholder="مثال: أكمل جميع حصص أسبوعك الأول لتحصل على هذا الخصم من متجر MOFIT."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-500/20"
              />
            </div>

            {/* Active toggle */}
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
              <span className="text-xs font-bold text-slate-800">
                تفعيل الكوبون فوراً للمستخدمين
              </span>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, isActive: e.target.checked }))
                }
                className="h-5 w-5 cursor-pointer accent-green-600"
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-b-4 border-green-700 bg-green-500 text-sm font-black text-slate-950 shadow-md shadow-green-500/25 transition-all hover:bg-green-400 active:translate-y-[2px] active:border-b-2 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : editingId ? (
                <Check className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>{editingId ? 'حفظ التعديلات' : 'إنشاء الكوبون والمهمة'}</span>
            </button>
          </form>

          {/* Coupons & Tasks List (7 cols) */}
          <section className="space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TicketPercent className="h-5 w-5 text-green-600" />
                <h2 className="font-display text-lg font-black text-slate-950">
                  الكوبونات والمهام الحالية
                </h2>
              </div>
              {couponsLoading && (
                <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
              )}
            </div>

            {!couponsLoading && coupons.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <TicketPercent className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 text-sm font-bold text-slate-700">
                  لا توجد كوبونات بعد
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  أنشئ أول كود كوبون واربطه بالمهمة المطلوبة من النموذج الجانبي.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {coupons.map((coupon) => {
                  const isBusy = busyId === coupon.id;
                  const isDeleting = confirmDeleteId === coupon.id;

                  return (
                    <article
                      key={coupon.id}
                      className={`rounded-3xl border bg-white p-4 shadow-sm transition-all sm:p-5 ${
                        coupon.isActive
                          ? 'border-slate-200'
                          : 'border-slate-200/80 bg-slate-50/70 opacity-80'
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleCopyCode(coupon)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-green-500/60 bg-slate-950 px-3 py-1.5 font-mono text-sm font-black tracking-wider text-green-400 transition-colors hover:bg-slate-800"
                            >
                              <span>{coupon.code}</span>
                              {copiedId === coupon.id ? (
                                <Check className="h-3.5 w-3.5 text-green-300" />
                              ) : (
                                <Copy className="h-3.5 w-3.5 text-slate-400" />
                              )}
                            </button>

                            <span className="rounded-lg bg-green-100 px-2.5 py-1 text-[11px] font-black text-green-800">
                              {coupon.discountLabel}
                            </span>

                            <span
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                coupon.isActive
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {coupon.isActive ? 'مفعّل' : 'متوقف'}
                            </span>
                          </div>

                          <div>
                            <h3 className="text-sm font-black text-slate-950 sm:text-base">
                              {coupon.rewardTitle}
                            </h3>
                            <p className="mt-0.5 text-xs font-bold text-slate-700">
                              المهمة: {formatCouponTaskSummary(coupon.taskType, coupon.taskValue)}
                            </p>
                            {coupon.rewardDescription && (
                              <p className="mt-1 text-xs leading-5 text-slate-500">
                                {coupon.rewardDescription}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-end">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleActive(coupon)}
                              className={`cursor-pointer rounded-xl border px-3 py-2 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                                coupon.isActive
                                  ? 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                                  : 'border-green-300 bg-green-50 text-green-800 hover:bg-green-100'
                              }`}
                            >
                              {coupon.isActive ? 'إيقاف' : 'تفعيل'}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEdit(coupon)}
                              aria-label="تعديل الكوبون"
                              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:border-green-500 hover:text-green-700"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setConfirmDeleteId(isDeleting ? null : coupon.id)
                              }
                              aria-label="حذف الكوبون"
                              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 transition-colors hover:bg-red-100"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          {isDeleting && (
                            <div className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5">
                              <span className="text-[11px] font-bold text-red-800">
                                تأكيد الحذف؟
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDelete(coupon.id)}
                                className="cursor-pointer rounded-lg bg-red-600 px-2 py-0.5 text-[11px] font-black text-white hover:bg-red-700"
                              >
                                حذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="cursor-pointer rounded-lg px-1.5 py-0.5 text-[11px] font-bold text-slate-600 hover:text-slate-900"
                              >
                                لا
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
