import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Crown,
  Loader2,
  Shield,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import {
  checkUsernameAvailable,
  isNetworkConnectionError,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabaseClient';
import type { AuthSession, PlanType } from '../types/runz';

interface LandingPageProps {
  onLoginSuccess: (session: AuthSession) => void;
  onEnterDemo: () => void;
}

type AuthViewMode = 'landing' | 'register' | 'login';

export default function LandingPage({
  onLoginSuccess,
  onEnterDemo,
}: LandingPageProps) {
  const [view, setView] = useState<AuthViewMode>('landing');
  const [selectedPlan, setSelectedPlan] = useState<PlanType>('free');

  // Register form state
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Feedback state
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showDemoFallback, setShowDemoFallback] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const openRegister = (plan: PlanType) => {
    setSelectedPlan(plan);
    setErrorMessage(null);
    setSuccessMessage(null);
    setShowDemoFallback(false);
    setView('register');
  };

  const openLogin = () => {
    setErrorMessage(null);
    setShowDemoFallback(false);
    setView('login');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setShowDemoFallback(false);

    const username = regUsername.trim();
    const email = regEmail.trim();
    const phone = regPhone.trim();

    if (username.length < 3) {
      setErrorMessage('اسم المستخدم يجب أن يتكون من 3 أحرف على الأقل.');
      return;
    }
    if (!email || !email.includes('@')) {
      setErrorMessage('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (!phone) {
      setErrorMessage('يرجى إدخال رقم الهاتف.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMessage('كلمة المرور يجب أن لا تقل عن 6 أحرف.');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setErrorMessage(
        'خدمة الحسابات (Supabase) غير مربوطة في بيئة التشغيل الحالية. يمكنك الدخول فوراً عبر نسخة الأدمن التجريبية المحلية.'
      );
      setShowDemoFallback(true);
      return;
    }

    setLoading(true);
    try {
      const check = await checkUsernameAvailable(username);
      if (check.networkError) {
        setErrorMessage(
          check.error ||
            'تعذّر الاتصال بخادم الحسابات (Supabase). تحقق من الشبكة أو ادخل عبر نسخة الأدمن التجريبية.'
        );
        setShowDemoFallback(true);
        return;
      }
      if (!check.available) {
        setErrorMessage('اسم المستخدم مسجّل بالفعل، يرجى اختيار اسم مستخدم آخر.');
        return;
      }

      const { error } = await supabase.auth.signUp({
        email,
        password: regPassword,
        options: {
          data: {
            username,
            phone,
            registration_type: selectedPlan,
          },
        },
      });

      if (error) {
        if (isNetworkConnectionError(error)) {
          setErrorMessage(
            'فشل الاتصال بالشبكة أثناء إنشاء الحساب. يمكنك متابعة التجربة فوراً في الوضع التجريبي المحلي.'
          );
          setShowDemoFallback(true);
          return;
        }
        const lowerMsg = error.message.toLowerCase();
        if (lowerMsg.includes('rate limit')) {
          setErrorMessage(
            'تم تجاوز حد رسائل البريد الإلكتروني المؤقت في Supabase. انتظر قليلاً أو عطّل خيار تأكيد البريد (Confirm email) في إعدادات Supabase مؤقتاً، أو جرّب الوضع التجريبي.'
          );
          setShowDemoFallback(true);
          return;
        }
        if (lowerMsg.includes('already')) {
          setErrorMessage('البريد الإلكتروني أو اسم المستخدم مسجّل مسبقاً.');
          return;
        }
        setErrorMessage(error.message || 'تعذّر إتمام إنشاء الحساب.');
        return;
      }

      setSuccessMessage('تم إنشاء حسابك بنجاح! يمكنك الآن تسجيل الدخول للبدء.');
      setLoginEmail(email);
      setLoginPassword('');
      setView('login');
    } catch (err) {
      setErrorMessage(
        isNetworkConnectionError(err)
          ? 'حدث خطأ اتصال بالشبكة (Failed to fetch). يمكنك استخدام الدخول التجريبي المحلي كخيار احتياطي.'
          : 'حدث خطأ غير متوقع أثناء التسجيل.'
      );
      setShowDemoFallback(true);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setShowDemoFallback(false);

    const email = loginEmail.trim();
    if (!email || !loginPassword) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setErrorMessage(
        'خدمة الحسابات (Supabase) غير مربوطة في بيئة التشغيل الحالية. استخدم زر الدخول التجريبي للمعاينة الكاملة.'
      );
      setShowDemoFallback(true);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: loginPassword,
      });

      if (error) {
        if (isNetworkConnectionError(error)) {
          setErrorMessage('تعذّر الاتصال بخادم تسجيل الدخول. جرّب الوضع التجريبي المحلي.');
          setShowDemoFallback(true);
          return;
        }
        setErrorMessage('بيانات الدخول غير صحيحة. يرجى التأكد من البريد الإلكتروني وكلمة المرور.');
        return;
      }

      const user = data.user;
      if (!user) {
        setErrorMessage('تعذّر استرجاع جلسة المستخدم.');
        return;
      }

      let username =
        (user.user_metadata?.username as string | undefined) ||
        email.split('@')[0] ||
        'العداء';
      let planType: PlanType =
        user.user_metadata?.registration_type === 'premium' ? 'premium' : 'free';
      let phone = user.user_metadata?.phone as string | undefined;

      const { data: profileRow } = await supabase
        .from('profiles')
        .select('username, plan_type, phone')
        .eq('id', user.id)
        .maybeSingle();

      if (profileRow) {
        if (profileRow.username) username = profileRow.username;
        if (profileRow.plan_type === 'premium' || profileRow.plan_type === 'admin_demo') {
          planType = profileRow.plan_type;
        } else if (profileRow.plan_type === 'free') {
          planType = 'free';
        }
        if (profileRow.phone) phone = profileRow.phone;
      }

      onLoginSuccess({
        userId: user.id,
        username,
        email: user.email ?? email,
        phone,
        planType,
        isDemo: false,
      });
    } catch (err) {
      setErrorMessage(
        isNetworkConnectionError(err)
          ? 'فشل الاتصال بخادم المصادقة. يمكنك الدخول عبر نسخة الأدمن التجريبية.'
          : 'حدث خطأ أثناء تسجيل الدخول.'
      );
      setShowDemoFallback(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      {/* Ambient emerald glow */}
      <div
        className="pointer-events-none fixed -top-32 right-1/4 h-[420px] w-[420px] rounded-full bg-green-500/20 blur-[120px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed -bottom-32 left-10 h-[360px] w-[360px] rounded-full bg-green-600/15 blur-[120px]"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8">
        {/* Top Logo */}
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setView('landing');
            }}
            className="group flex cursor-pointer items-center gap-3 focus-visible:outline-none"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-xl font-black italic text-slate-950 transition-colors duration-200 group-hover:bg-green-500">
              R
            </span>
            <span className="font-display text-2xl font-black italic uppercase tracking-tighter text-white">
              RUNZ
            </span>
          </button>

          {view !== 'landing' && (
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setView('landing');
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-800 bg-slate-900/60 px-4 py-2 text-sm text-slate-300 transition-colors hover:border-green-500/50 hover:text-white"
            >
              <ArrowRight className="h-4 w-4" />
              العودة للرئيسية
            </button>
          )}
        </header>

        {/* Main animated views */}
        <main className="flex flex-1 flex-col items-center justify-center py-10">
          <AnimatePresence mode="wait">
            {view === 'landing' && (
              <motion.section
                key="landing"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.28 }}
                className="flex w-full max-w-4xl flex-col items-center text-center"
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-green-500/30 bg-green-500/10 px-4 py-1.5 text-xs font-semibold text-green-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  الجيل الجديد من التدريب الرياضي
                </div>

                <h1 className="font-display mt-6 text-4xl font-black leading-tight tracking-tight sm:text-6xl">
                  <span className="block text-white">التدريب الرياضي المبني على</span>
                  <span className="mt-1 block bg-gradient-to-l from-green-600 via-green-400 to-white bg-clip-text text-transparent">
                    أسس علمية صلبة
                  </span>
                </h1>

                <p className="mt-5 max-w-2xl text-base leading-8 text-slate-400 sm:text-lg">
                  انضم إلى نخبة العدائين مع برامج تدريبية مخصصة 100% لتناسب أهدافك، مستواك، وطبيعة جسمك. تقنيات احترافية الآن بين يديك.
                </p>

                {/* Two Plan CTAs */}
                <div className="mt-9 grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => openRegister('free')}
                    className="flex cursor-pointer flex-col items-start rounded-3xl border border-slate-800 bg-slate-900 p-6 text-right transition-all hover:border-slate-600 hover:bg-slate-900/90"
                  >
                    <span className="text-xs font-bold tracking-wider text-slate-400">
                      FREE ACCESS
                    </span>
                    <span className="font-display mt-1 text-2xl font-black text-white">
                      النسخة المجانية
                    </span>
                    <span className="mt-2 text-xs leading-6 text-slate-400">
                      فتح الشهر الأول كاملاً (4 أسابيع متسلسلة) + المولد الأساسي وتقرير الجاهزية.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openRegister('premium')}
                    className="flex cursor-pointer flex-col items-start rounded-3xl bg-green-500 p-6 text-right text-black shadow-[0_0_40px_-8px_rgba(34,197,94,0.55)] transition-all hover:bg-green-400"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-black tracking-wider text-black/80">
                      <Crown className="h-3.5 w-3.5" />
                      PREMIUM ACCESS
                    </span>
                    <span className="font-display mt-1 text-2xl font-black text-black">
                      النسخة المميزة
                    </span>
                    <span className="mt-2 text-xs font-medium leading-6 text-black/80">
                      فتح الأشهر المتتالية غير المحدودة + التحليل الفسيولوجي المتقدم + حفظ السجل الكامل.
                    </span>
                  </button>
                </div>

                {/* Direct Admin Demo Mode Button */}
                <button
                  type="button"
                  onClick={onEnterDemo}
                  className="mt-5 inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-green-500/40 bg-slate-900/70 px-6 py-3.5 text-sm font-bold text-green-400 backdrop-blur-xl transition-colors hover:bg-green-500/15 hover:text-green-300"
                >
                  <Zap className="h-4 w-4" />
                  دخول نسخة الأدمن التجريبية (معاينة واجهة البرنامج)
                </button>

                <button
                  type="button"
                  onClick={openLogin}
                  className="mt-5 cursor-pointer text-sm text-slate-400 underline decoration-slate-700 underline-offset-8 transition-colors hover:text-white hover:decoration-green-500"
                >
                  لديك حساب بالفعل؟ تسجيل الدخول
                </button>
              </motion.section>
            )}

            {view === 'register' && (
              <motion.section
                key="register"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.24 }}
                className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/50 p-7 backdrop-blur-xl sm:p-8"
              >
                <div className="mb-6">
                  <span
                    className={`inline-block rounded-full px-3 py-1 text-[11px] font-black tracking-wider ${
                      selectedPlan === 'premium'
                        ? 'bg-green-500/20 text-green-400'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {selectedPlan === 'premium' ? 'PREMIUM ACCESS' : 'FREE ACCESS'}
                  </span>
                  <h2 className="font-display mt-3 text-2xl font-black text-white">
                    إنشاء حساب جديد في RUNZ
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    {selectedPlan === 'premium'
                      ? 'صلاحية كاملة للأشهر المتتالية وحفظ السجل والتحليل المتقدم.'
                      : 'ابدأ مجاناً بالشهر الأول مع نظام التدرج الأسبوعي.'}
                  </p>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="mb-4 rounded-2xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs leading-6 text-red-300"
                  >
                    <p>{errorMessage}</p>
                    {showDemoFallback && (
                      <button
                        type="button"
                        onClick={onEnterDemo}
                        className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-green-500 px-3 py-1.5 text-xs font-bold text-black transition-colors hover:bg-green-400"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        الدخول السريع للوضع التجريبي المحلي
                      </button>
                    )}
                  </div>
                )}

                <form onSubmit={(e) => void handleRegister(e)} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      اسم المستخدم (فريد · 3 أحرف على الأقل)
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="مثال: ahmed_runner"
                      className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      البريد الإلكتروني
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      رقم الهاتف
                    </label>
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+966 5X XXX XXXX"
                      className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      كلمة المرور
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="6 أحرف على الأقل"
                      className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-green-500 text-sm font-black text-black transition-colors hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        جارٍ التحقق وإنشاء الحساب...
                      </>
                    ) : (
                      'إنشاء الحساب والمتابعة'
                    )}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={openLogin}
                  className="mt-5 w-full cursor-pointer text-center text-xs text-slate-400 hover:text-white"
                >
                  لديك حساب بالفعل؟ تسجيل الدخول
                </button>
              </motion.section>
            )}

            {view === 'login' && (
              <motion.section
                key="login"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.24 }}
                className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/50 p-7 backdrop-blur-xl sm:p-8"
              >
                <h2 className="font-display text-2xl font-black text-white">
                  تسجيل الدخول إلى RUNZ
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  أدخل بريدك الإلكتروني وكلمة المرور لاستئناف برنامجك المحفوظ.
                </p>

                {successMessage && (
                  <div className="mt-4 flex items-start gap-2 rounded-2xl border border-green-500/40 bg-green-500/10 p-3.5 text-xs text-green-300">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{successMessage}</span>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs leading-6 text-red-300"
                  >
                    <p>{errorMessage}</p>
                    {showDemoFallback && (
                      <button
                        type="button"
                        onClick={onEnterDemo}
                        className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-green-500 px-3 py-1.5 text-xs font-bold text-black transition-colors hover:bg-green-400"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        دخول نسخة الأدمن التجريبية
                      </button>
                    )}
                  </div>
                )}

                <form onSubmit={(e) => void handleLogin(e)} className="mt-5 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      البريد الإلكتروني
                    </label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      كلمة المرور
                    </label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-green-500 text-sm font-black text-black transition-colors hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        جارٍ الدخول...
                      </>
                    ) : (
                      'تسجيل الدخول'
                    )}
                  </button>
                </form>

                <div className="mt-5 flex flex-col gap-2 text-center">
                  <button
                    type="button"
                    onClick={() => openRegister('free')}
                    className="cursor-pointer text-xs text-slate-400 hover:text-white"
                  >
                    ليس لديك حساب؟ إنشاء حساب جديد
                  </button>
                  <button
                    type="button"
                    onClick={onEnterDemo}
                    className="cursor-pointer text-xs font-semibold text-green-400 hover:text-green-300"
                  >
                    أو جرّب نسخة الأدمن التجريبية مباشرة
                  </button>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </main>

        {/* Bottom 4 Features Strip */}
        <footer className="mt-auto border-t border-slate-900 pt-6">
          <div className="grid grid-cols-2 gap-4 text-xs text-slate-400 sm:grid-cols-4">
            <div className="flex items-center justify-center gap-2">
              <Shield className="h-4 w-4 text-green-500" />
              <span>حماية البيانات</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <Zap className="h-4 w-4 text-green-500" />
              <span>استجابة ذكية</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <TrendingUp className="h-4 w-4 text-green-500" />
              <span>نتائج مثبتة</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <Activity className="h-4 w-4 text-green-500" />
              <span>رصد حي للجهد</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
