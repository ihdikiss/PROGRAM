import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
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
import type { AuthSession } from '../types/runz';
import MofitLogo from './MofitLogo';

interface LandingPageProps {
  onLoginSuccess: (session: AuthSession) => void;
  initialView?: 'landing' | 'register' | 'login';
  onBack?: () => void;
  backLabel?: string;
}

type AuthViewMode = 'landing' | 'register' | 'login';

export default function LandingPage({
  onLoginSuccess,
  initialView = 'landing',
  onBack,
  backLabel = 'العودة للرئيسية',
}: LandingPageProps) {
  const [view, setView] = useState<AuthViewMode>(initialView);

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
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const openRegister = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setView('register');
  };

  const openLogin = () => {
    setErrorMessage(null);
    setView('login');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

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
        'خدمة الحسابات غير متاحة حالياً. يرجى التحقق من إعدادات الاتصال والمحاولة مجدداً.'
      );
      return;
    }

    setLoading(true);
    try {
      const check = await checkUsernameAvailable(username);
      if (check.networkError) {
        setErrorMessage(
          check.error || 'تعذّر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مجدداً.'
        );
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
            registration_type: 'free',
          },
        },
      });

      if (error) {
        if (isNetworkConnectionError(error)) {
          setErrorMessage('فشل الاتصال بالشبكة أثناء إنشاء الحساب. يرجى المحاولة مجدداً.');
          return;
        }
        const lowerMsg = error.message.toLowerCase();
        if (lowerMsg.includes('rate limit')) {
          setErrorMessage(
            'تم تجاوز حد إرسال رسائل البريد المؤقت. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.'
          );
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
          ? 'حدث خطأ في الاتصال بالشبكة. يرجى المحاولة مرة أخرى.'
          : 'حدث خطأ غير متوقع أثناء التسجيل.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const email = loginEmail.trim();
    if (!email || !loginPassword) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setErrorMessage(
        'خدمة تسجيل الدخول غير متاحة حالياً. يرجى التحقق من إعدادات الاتصال والمحاولة مجدداً.'
      );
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
          setErrorMessage('تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت وحاول مجدداً.');
          return;
        }
        setErrorMessage(
          'بيانات الدخول غير صحيحة. يرجى التأكد من البريد الإلكتروني وكلمة المرور.'
        );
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
      let phone = user.user_metadata?.phone as string | undefined;

      const { data: profileRow } = await supabase
        .from('profiles')
        .select('username, phone')
        .eq('id', user.id)
        .maybeSingle();

      if (profileRow) {
        if (profileRow.username) username = profileRow.username;
        if (profileRow.phone) phone = profileRow.phone;
      }

      onLoginSuccess({
        userId: user.id,
        username,
        email: user.email ?? email,
        phone,
      });
    } catch (err) {
      setErrorMessage(
        isNetworkConnectionError(err)
          ? 'فشل الاتصال بالخادم. يرجى المحاولة مرة أخرى.'
          : 'حدث خطأ أثناء تسجيل الدخول.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      {/* Ambient emerald glow */}
      <div
        className="pointer-events-none fixed -top-32 right-1/4 h-[380px] w-[380px] rounded-full bg-green-500/20 blur-[120px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed -bottom-32 left-10 h-[340px] w-[340px] rounded-full bg-green-600/15 blur-[120px]"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6 sm:px-6 sm:py-8">
        {/* Top Logo */}
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              if (onBack) {
                onBack();
              } else {
                setView('landing');
              }
            }}
            className="group flex min-h-[44px] cursor-pointer items-center gap-2.5 focus-visible:outline-none"
          >
            <span className="inline-flex items-center rounded-2xl border border-slate-800/90 bg-slate-900/75 px-3.5 py-2 shadow-lg shadow-black/40 backdrop-blur-md transition-all duration-200 group-hover:border-green-400/50 group-hover:shadow-[0_0_24px_-6px_rgba(57,255,20,0.4)]">
              <MofitLogo variant="dark" size="md" />
            </span>
          </button>

          {(view !== 'landing' || onBack) && (
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                if (onBack) {
                  onBack();
                } else {
                  setView('landing');
                }
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-4 text-xs font-bold text-slate-200 transition-all hover:border-green-500/50 hover:text-white active:scale-[0.98] sm:text-sm"
            >
              <ArrowRight className="h-4 w-4" />
              <span>{backLabel}</span>
            </button>
          )}
        </header>

        {/* Main animated views */}
        <main className="flex flex-1 flex-col items-center justify-center py-8 sm:py-10">
          <AnimatePresence mode="wait">
            {view === 'landing' && (
              <motion.section
                key="landing"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.28 }}
                className="flex w-full max-w-3xl flex-col items-center text-center"
              >
                <div className="inline-flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-3.5 py-1.5 text-xs font-bold text-green-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>خطتك الشخصية للجري</span>
                </div>

                <h1 className="font-display mt-5 text-3xl font-black leading-tight tracking-tight sm:mt-6 sm:text-5xl md:text-6xl">
                  <span className="block text-white">برنامج جري مخصص</span>
                  <span className="mt-1 block bg-gradient-to-l from-green-500 via-green-400 to-white bg-clip-text text-transparent">
                    يناسب جسدك وهدفك
                  </span>
                </h1>

                <p className="mt-4 max-w-xl text-sm leading-7 text-slate-400 sm:mt-5 sm:text-base sm:leading-8">
                  خطوات واضحة، تمارين تقوية، وتدرج أسبوعي آمن يرفع لياقتك ويحمي مفاصلك في كل حصة.
                </p>

                {/* Single joyful, tactile primary CTA */}
                <div className="mt-8 w-full max-w-md sm:mt-10">
                  <motion.button
                    type="button"
                    onClick={openRegister}
                    whileHover={{ scale: 1.03, y: -2 }}
                    whileTap={{ scale: 0.96, y: 2 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                    className="group relative flex h-16 w-full cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-2xl border-b-[5px] border-green-700 bg-gradient-to-l from-emerald-500 via-green-500 to-green-400 px-6 text-base font-black text-slate-950 shadow-[0_14px_40px_-8px_rgba(34,197,94,0.65)] transition-shadow duration-200 hover:shadow-[0_18px_48px_-6px_rgba(34,197,94,0.85)] active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 sm:text-lg"
                  >
                    {/* Light shimmer sweep on hover */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
                    />
                    <span className="relative z-10">
                      أنشئ برنامجك الرياضي للجري
                    </span>
                    <ArrowLeft className="relative z-10 h-5 w-5 shrink-0 transition-transform duration-200 group-hover:-translate-x-1" />
                  </motion.button>
                </div>

                <button
                  type="button"
                  onClick={openLogin}
                  className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center px-3 text-sm font-medium text-slate-400 underline decoration-slate-700 underline-offset-8 transition-colors hover:text-white hover:decoration-green-500"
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
                className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-xl sm:p-8"
              >
                <div className="mb-5">
                  <h2 className="font-display text-2xl font-black text-white">
                    إنشاء حساب جديد في MOFIT
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    أنشئ حسابك لبناء برنامجك وحفظ تقدمك الأسبوعي والشهري.
                  </p>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="mb-4 rounded-2xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs leading-6 text-red-300"
                  >
                    {errorMessage}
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
                      className="h-12 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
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
                      className="h-12 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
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
                      className="h-12 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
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
                      className="h-12 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex h-13 min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-green-700 bg-green-500 text-sm font-black text-slate-950 shadow-lg shadow-green-500/25 transition-all hover:bg-green-400 active:translate-y-[2px] active:border-b-2 disabled:cursor-not-allowed disabled:opacity-60"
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
                  className="mt-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center text-xs text-slate-400 hover:text-white"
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
                className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-xl sm:p-8"
              >
                <h2 className="font-display text-2xl font-black text-white">
                  تسجيل الدخول إلى MOFIT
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
                    {errorMessage}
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
                      className="h-12 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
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
                      className="h-12 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex h-13 min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-b-4 border-green-700 bg-green-500 text-sm font-black text-slate-950 shadow-lg shadow-green-500/25 transition-all hover:bg-green-400 active:translate-y-[2px] active:border-b-2 disabled:cursor-not-allowed disabled:opacity-60"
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

                <button
                  type="button"
                  onClick={openRegister}
                  className="mt-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center text-xs text-slate-400 hover:text-white"
                >
                  ليس لديك حساب؟ أنشئ حسابك الآن
                </button>
              </motion.section>
            )}
          </AnimatePresence>
        </main>

        {/* Bottom 4 Features Strip */}
        <footer className="mt-auto border-t border-slate-900 pt-5">
          <div className="grid grid-cols-2 gap-3 text-xs text-slate-400 sm:grid-cols-4 sm:gap-4">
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
              <span>تدرج واضح</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <Activity className="h-4 w-4 text-green-500" />
              <span>متابعة الإنجاز</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
