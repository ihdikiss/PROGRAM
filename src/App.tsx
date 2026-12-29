import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Gift, HeartPulse, LogIn, LogOut, ShoppingBag, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import HealthReportModal from './components/HealthReportModal';
import LandingPage from './components/LandingPage';
import MofitLogo from './components/MofitLogo';
import ProgramView from './components/ProgramView';
import UserForm from './components/UserForm';
import { MOFIT_STORE_URL } from './lib/storeConfig';
import {
  fetchActiveProgram,
  fetchAthleteProfile,
  fetchSessionCompletions,
  saveNewActiveProgram,
  supabase,
  updateActiveProgramJson,
  upsertAthleteProfile,
  upsertSessionCompletion,
} from './lib/supabaseClient';
import { makeCompletionKey } from './types/runz';
import type {
  AuthSession,
  CoachingProgram,
  MonthlyPlan,
  SessionCompletionMap,
  UserProfileInput,
} from './types/runz';

type OnboardingStep = 'form' | 'profile_report' | 'auth';

const PENDING_PROFILE_STORAGE_KEY = 'MOFIT_PENDING_PROFILE';

const DEFAULT_PROFILE: UserProfileInput = {
  gender: 'male',
  age: 0,
  weight: 0,
  height: 0,
  skillLevel: 'beginner',
  goal: 'fitness',
  programType: 'weekly_full',
};

function readPendingProfile(): UserProfileInput | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfileInput;
  } catch {
    return null;
  }
}

function savePendingProfile(next: UserProfileInput) {
  try {
    window.sessionStorage.setItem(PENDING_PROFILE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function clearPendingProfile() {
  try {
    window.sessionStorage.removeItem(PENDING_PROFILE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [initializing, setInitializing] = useState(true);

  const [step, setStep] = useState<OnboardingStep>('form');
  const [authInitialView, setAuthInitialView] = useState<'register' | 'login'>('register');
  const [hasPendingProfile, setHasPendingProfile] = useState<boolean>(() =>
    Boolean(readPendingProfile())
  );

  const [profile, setProfile] = useState<UserProfileInput>(
    () => readPendingProfile() ?? DEFAULT_PROFILE
  );
  const [program, setProgram] = useState<CoachingProgram | null>(null);
  const [programId, setProgramId] = useState<string | null>(null);
  const [completions, setCompletions] = useState<SessionCompletionMap>({});

  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingMonth, setIsGeneratingMonth] = useState(false);
  const [isHealthModalOpen, setIsHealthModalOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const [welcomeText, setWelcomeText] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: 'error' | 'success' | 'info';
    text: string;
  } | null>(null);

  const triggerWelcome = (username: string) => {
    setWelcomeText(`مرحبا أيها العداء ${username}`);
  };

  // Auto-dismiss literal welcome toast after 5 seconds
  useEffect(() => {
    if (!welcomeText) return;
    const timer = window.setTimeout(() => setWelcomeText(null), 5000);
    return () => window.clearTimeout(timer);
  }, [welcomeText]);

  // Close account dropdown on outside click or Escape
  useEffect(() => {
    if (!isAccountMenuOpen) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setIsAccountMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isAccountMenuOpen]);

  // Generate & save initial program for an authenticated user
  const generateAndSaveProgram = async (
    userId: string,
    targetProfile: UserProfileInput
  ) => {
    setIsGenerating(true);
    setBanner(null);

    try {
      const res = await fetch('/api/gemini/generate-initial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: targetProfile }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'تعذّر توليد البرنامج التدريبي.');
      }
      const generated = data.program as CoachingProgram;

      await upsertAthleteProfile(userId, targetProfile);
      const newId = await saveNewActiveProgram(userId, generated);
      setProgramId(newId);
      setProgram(generated);
      setCompletions({});
      clearPendingProfile();
      setHasPendingProfile(false);
      setBanner({
        type: 'success',
        text: 'تم تجهيز برنامجك التدريبي بنجاح.',
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'حدث خطأ أثناء توليد البرنامج التدريبي.',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  // Hydrate Supabase session on boot
  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user;
        if (user && mounted) {
          let username =
            (user.user_metadata?.username as string | undefined) ||
            user.email?.split('@')[0] ||
            'العداء';

          const { data: profileRow } = await supabase
            .from('profiles')
            .select('username, phone')
            .eq('id', user.id)
            .maybeSingle();

          if (profileRow?.username) {
            username = profileRow.username;
          }

          const hydrated: AuthSession = {
            userId: user.id,
            username,
            email: user.email ?? '',
            phone: profileRow?.phone ?? (user.user_metadata?.phone as string | undefined),
          };
          setSession(hydrated);

          const [savedProfile, savedProg] = await Promise.all([
            fetchAthleteProfile(user.id),
            fetchActiveProgram(user.id),
          ]);
          if (savedProfile && mounted) setProfile(savedProfile);
          if (savedProg && mounted) {
            setProgram(savedProg.program);
            setProgramId(savedProg.id);
            const savedComp = await fetchSessionCompletions(user.id, savedProg.id);
            if (mounted) setCompletions(savedComp);
          }
        }
      }

      if (mounted) setInitializing(false);
    }

    void hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  // After Step 3 sign-in: either auto-generate from the profile entered in Steps 1–2,
  // or load the returning user's saved program straight away.
  const handleLoginSuccess = async (nextSession: AuthSession) => {
    setSession(nextSession);
    setBanner(null);
    triggerWelcome(nextSession.username);

    const pending = readPendingProfile();
    if (pending && hasPendingProfile) {
      setProfile(pending);
      await generateAndSaveProgram(nextSession.userId, pending);
      return;
    }

    if (supabase) {
      try {
        const [savedProfile, savedProg] = await Promise.all([
          fetchAthleteProfile(nextSession.userId),
          fetchActiveProgram(nextSession.userId),
        ]);
        if (savedProfile) setProfile(savedProfile);
        if (savedProg) {
          setProgram(savedProg.program);
          setProgramId(savedProg.id);
          const savedComp = await fetchSessionCompletions(
            nextSession.userId,
            savedProg.id
          );
          setCompletions(savedComp);
        } else {
          setProgram(null);
          setProgramId(null);
          setCompletions({});
        }
      } catch {
        setBanner({
          type: 'error',
          text: 'تعذّر تحميل السجل السابق من قاعدة البيانات، لكن يمكنك توليد برنامج جديد الآن.',
        });
      }
    }
  };

  const handleLogout = async () => {
    setIsAccountMenuOpen(false);
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProgram(null);
    setProgramId(null);
    setCompletions({});
    setWelcomeText(null);
    setBanner(null);
    clearPendingProfile();
    setHasPendingProfile(false);
    setStep('form');
  };

  const handleGuestFormSubmit = () => {
    savePendingProfile(profile);
    setHasPendingProfile(true);
    setBanner(null);
    setStep('profile_report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGenerateInitial = async () => {
    if (!session) return;
    await generateAndSaveProgram(session.userId, profile);
  };

  const handleGenerateNextMonth = async (nextMonthNumber: number) => {
    if (!session || !program) return;
    setIsGeneratingMonth(true);
    setBanner(null);

    try {
      const previousTitle = program.months[program.months.length - 1]?.title;
      const res = await fetch('/api/gemini/generate-month', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          monthNumber: nextMonthNumber,
          previousTitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'تعذّر توليد خطة الشهر التالي.');
      }
      const nextMonth = data.month as MonthlyPlan;

      const updatedProgram: CoachingProgram = {
        ...program,
        months: [...program.months, nextMonth],
      };

      setProgram(updatedProgram);

      if (programId) {
        await updateActiveProgramJson(programId, session.userId, updatedProgram);
      }

      setBanner({
        type: 'success',
        text: `تم فتح الشهر ${nextMonthNumber} بنجاح مع رفع التدرج التدريبي.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'تعذّر توليد خطة الشهر التالي.',
      });
    } finally {
      setIsGeneratingMonth(false);
    }
  };

  const handleToggleDay = (
    monthNumber: number,
    weekNumber: number,
    dayName: string
  ) => {
    if (!session) return;
    const key = makeCompletionKey(monthNumber, weekNumber, dayName);
    const nextValue = !(Boolean(completions[key]) === true);

    const updated: SessionCompletionMap = {
      ...completions,
      [key]: nextValue,
    };
    setCompletions(updated);

    if (programId) {
      void upsertSessionCompletion({
        userId: session.userId,
        programId,
        monthNumber,
        weekNumber,
        dayName,
        completed: nextValue,
      });
    }
  };

  const handleResetProgram = () => {
    setProgram(null);
    setProgramId(null);
    setCompletions({});
    setBanner(null);
  };

  if (initializing || (session && !program && isGenerating)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-white">
        <div className="text-center">
          <div className="inline-flex items-center justify-center rounded-3xl border border-slate-800 bg-slate-900/80 px-6 py-4 shadow-[0_0_40px_-10px_rgba(57,255,20,0.4)]">
            <MofitLogo variant="dark" size="lg" />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-300">
            {isGenerating ? 'جارٍ تجهيز برنامجك التدريبي...' : 'جارٍ التحميل...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Literal Floating Welcome Toast */}
      <AnimatePresence>
        {welcomeText && (
          <motion.div
            initial={{ opacity: 0, y: -30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.25 }}
            className="no-print fixed left-1/2 top-5 z-[60] -translate-x-1/2 rounded-2xl border-4 border-black bg-green-500 px-6 py-3.5 text-center text-base font-black text-black shadow-2xl sm:text-lg"
            role="status"
          >
            {welcomeText}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Step 3: Auth page (after 'مستعد الآن للبرنامج' or direct login click) */}
      {!session && step === 'auth' ? (
        <LandingPage
          initialView={authInitialView}
          onBack={() =>
            setStep(
              authInitialView === 'login' && !hasPendingProfile
                ? 'form'
                : 'profile_report'
            )
          }
          backLabel={
            authInitialView === 'login' && !hasPendingProfile
              ? 'العودة للبيانات'
              : 'العودة لملفك الفسيولوجي'
          }
          onLoginSuccess={(s) => void handleLoginSuccess(s)}
        />
      ) : (
        <div className="min-h-screen bg-slate-50 md:bg-slate-100 md:px-6 md:py-8">
          <div className="mx-auto min-h-screen max-w-6xl bg-slate-50 md:min-h-0 md:rounded-[2.25rem] md:border-[6px] md:border-slate-200 md:p-8 md:shadow-2xl">
            {/* Compact Sticky Mobile-First Header */}
            <header className="no-print sticky top-0 z-30 border-b border-slate-200/90 bg-slate-50/95 px-3 py-2.5 backdrop-blur-md sm:px-4 md:static md:mb-8 md:rounded-none md:bg-transparent md:px-0 md:pb-6 md:pt-0 md:backdrop-blur-none">
              <div className="flex h-11 items-center justify-between gap-2">
                <div className="min-w-0">
                  <h1 className="flex items-center">
                    <MofitLogo variant="light" size="md" />
                  </h1>
                  <p className="mt-0.5 hidden text-xs font-medium text-slate-500 md:block">
                    خطة جري مخصصة لهدفك ومستواك.
                  </p>
                </div>

                {session ? (
                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    {/* MOFIT Store Discovery Button beside Physiological Profile */}
                    <a
                      href={MOFIT_STORE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 overflow-hidden rounded-xl border-b-[3px] border-green-700 bg-gradient-to-l from-emerald-500 via-green-500 to-green-400 px-2.5 text-[11px] font-black text-slate-950 shadow-[0_6px_20px_-6px_rgba(34,197,94,0.7)] transition-all duration-200 hover:-translate-y-[1px] hover:shadow-[0_10px_26px_-6px_rgba(34,197,94,0.9)] active:translate-y-[1px] active:border-b sm:px-3.5 sm:text-xs"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
                      />
                      <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-slate-950/50" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-slate-950" />
                      </span>
                      <ShoppingBag className="relative z-10 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                      <span className="relative z-10 sm:hidden">معداتك</span>
                      <span className="relative z-10 hidden sm:inline">
                        متجر معداتك الرياضية
                      </span>
                    </a>

                    {/* Physiological Profile trigger */}
                    <button
                      type="button"
                      onClick={() => setIsHealthModalOpen(true)}
                      className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 border-b-2 border-b-slate-300 bg-white px-2.5 text-[11px] font-black text-slate-900 shadow-sm transition-all hover:border-green-500/70 hover:bg-green-50/40 active:translate-y-[1px] active:border-b sm:px-3.5 sm:text-xs"
                    >
                      <HeartPulse className="h-4 w-4 shrink-0 text-green-600" />
                      <span className="sm:hidden">ملفك</span>
                      <span className="hidden sm:inline">ملفك الفسيولوجي</span>
                    </button>

                    {/* Progressive Account Menu (keeps logout clean & deliberate) */}
                    <div ref={accountMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setIsAccountMenuOpen((prev) => !prev)}
                        aria-expanded={isAccountMenuOpen}
                        aria-haspopup="menu"
                        aria-label="قائمة الحساب"
                        className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 border-b-2 border-b-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900 shadow-sm transition-all hover:bg-slate-100 active:translate-y-[1px] active:border-b sm:px-3"
                      >
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-950 text-[11px] font-black text-green-400">
                          {(session.username?.trim()?.[0] || 'ع').toUpperCase()}
                        </span>
                        <span className="hidden max-w-[110px] truncate sm:inline">
                          {session.username}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-150 ${
                            isAccountMenuOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      <AnimatePresence>
                        {isAccountMenuOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 6, scale: 0.97 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 6, scale: 0.97 }}
                            transition={{ duration: 0.14 }}
                            role="menu"
                            className="absolute left-0 top-[calc(100%+0.5rem)] z-40 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl"
                          >
                            <div className="border-b border-slate-100 px-3 py-2.5">
                              <p className="truncate text-sm font-black text-slate-950">
                                {session.username}
                              </p>
                              <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                                حساب العداء
                              </p>
                            </div>

                            <div className="py-1">
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsAccountMenuOpen(false);
                                  setIsHealthModalOpen(true);
                                }}
                                className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-right text-xs font-bold text-slate-800 transition-colors hover:bg-slate-100"
                              >
                                <HeartPulse className="h-4 w-4 shrink-0 text-green-600" />
                                <span>ملفك الفسيولوجي</span>
                              </button>
                              <a
                                href={MOFIT_STORE_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                role="menuitem"
                                onClick={() => setIsAccountMenuOpen(false)}
                                className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-right text-xs font-bold text-slate-800 transition-colors hover:bg-green-50"
                              >
                                <ShoppingBag className="h-4 w-4 shrink-0 text-green-600" />
                                <span>متجر معداتك الرياضية</span>
                              </a>
                            </div>

                            <div className="border-t border-slate-100 pt-1">
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => void handleLogout()}
                                className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-right text-xs font-bold text-red-600 transition-colors hover:bg-red-50 active:bg-red-100"
                              >
                                <LogOut className="h-4 w-4 shrink-0" />
                                <span>تسجيل الخروج</span>
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                ) : (
                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <a
                      href={MOFIT_STORE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 overflow-hidden rounded-xl border-b-[3px] border-green-700 bg-gradient-to-l from-emerald-500 via-green-500 to-green-400 px-2.5 text-[11px] font-black text-slate-950 shadow-[0_6px_20px_-6px_rgba(34,197,94,0.7)] transition-all duration-200 hover:-translate-y-[1px] hover:shadow-[0_10px_26px_-6px_rgba(34,197,94,0.9)] active:translate-y-[1px] active:border-b sm:px-3.5 sm:text-xs"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
                      />
                      <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-slate-950/50" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-slate-950" />
                      </span>
                      <ShoppingBag className="relative z-10 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                      <span className="relative z-10 sm:hidden">معداتك</span>
                      <span className="relative z-10 hidden sm:inline">
                        متجر معداتك الرياضية
                      </span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthInitialView('login');
                        setStep('auth');
                      }}
                      className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 border-b-2 border-b-slate-300 bg-white px-3 text-xs font-black text-slate-900 shadow-sm transition-all hover:border-green-500/70 hover:bg-green-50/40 active:translate-y-[1px] active:border-b sm:px-3.5"
                    >
                      <LogIn className="h-4 w-4 shrink-0 text-green-600" />
                      <span>تسجيل الدخول</span>
                    </button>
                  </div>
                )}
              </div>
            </header>

            <main className="px-4 py-4 md:px-0 md:py-0">
              {/* Inline status banner (No window.alert) */}
              {banner && (
                <div
                  role={banner.type === 'error' ? 'alert' : 'status'}
                  className={`no-print mb-4 flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold sm:mb-6 sm:text-sm ${
                    banner.type === 'error'
                      ? 'border-red-300 bg-red-50 text-red-900'
                      : banner.type === 'success'
                      ? 'border-green-300 bg-green-50 text-green-900'
                      : 'border-slate-300 bg-white text-slate-800'
                  }`}
                >
                  <span>{banner.text}</span>
                  <button
                    type="button"
                    onClick={() => setBanner(null)}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg opacity-70 hover:bg-black/5 hover:opacity-100"
                    aria-label="إغلاق الرسالة"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Step 2 (Guest): Physiological Profile Page */}
              {!session && step === 'profile_report' ? (
                <HealthReportModal
                  mode="page"
                  isOpen
                  profile={profile}
                  onClose={() => setStep('form')}
                  onBack={() => setStep('form')}
                  primaryButtonLabel="مستعد الآن للبرنامج"
                  onPrimaryAction={() => {
                    savePendingProfile(profile);
                    setHasPendingProfile(true);
                    setAuthInitialView('register');
                    setStep('auth');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              ) : !session || !program ? (
                /* Step 1 (Home / Form): Training Data Page */
                <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-6 lg:grid-cols-12">
                  {/* Right Column (5 cols — Editorial Brand Hero Card) */}
                  <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-xl sm:p-7 lg:col-span-5 lg:rounded-[2rem]">
                    <div
                      className="pointer-events-none absolute -bottom-24 -left-24 h-60 w-60 rounded-full bg-green-500/20 blur-[85px]"
                      aria-hidden="true"
                    />
                    <div
                      className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-emerald-400/10 blur-[65px]"
                      aria-hidden="true"
                    />

                    <div className="relative z-10">
                      {/* Brand Lockup Line */}
                      <div className="flex items-center gap-2.5" dir="ltr">
                        <span
                          aria-hidden="true"
                          className="h-[3px] w-7 rounded-full bg-green-400 shadow-[0_0_12px_rgba(74,222,128,0.85)]"
                        />
                        <span className="font-display text-sm font-black tracking-[0.24em] text-green-400">
                          MOFIT
                        </span>
                      </div>

                      {/* Primary Brand Statement */}
                      <h2 className="font-display mt-3.5 text-2xl font-black leading-[1.32] tracking-tight text-white sm:mt-5 sm:text-[1.95rem] lg:text-[2.15rem]">
                        <span className="block">
                          مدربك{' '}
                          <span className="bg-gradient-to-l from-green-300 via-green-400 to-emerald-400 bg-clip-text text-transparent">
                            ومتجرك الرياضي
                          </span>
                        </span>
                        <span className="mt-0.5 block text-white">
                          في مكان واحد.
                        </span>
                      </h2>

                      {/* Creative Accent-Ruled Subheadline */}
                      <p className="mt-3.5 border-r-2 border-green-400/75 pr-3.5 text-sm leading-7 text-slate-300 sm:mt-4 sm:text-[15px]">
                        <strong className="font-bold text-white">
                          برامج تدريبية مجانية
                        </strong>{' '}
                        ومعدات رياضية{' '}
                        <strong className="font-bold text-green-300">
                          بأثمنة تنافسية في المغرب.
                        </strong>
                      </p>
                    </div>

                    <div className="relative z-10 mt-6 flex flex-1 flex-col items-stretch justify-center gap-3.5 border-t border-slate-800/80 pt-5 lg:mt-8 lg:gap-4 lg:pt-7">
                      {/* Progressive Week-1 Gift Teaser */}
                      <div className="relative overflow-hidden rounded-2xl border border-amber-300/25 bg-gradient-to-l from-green-500/12 via-slate-900/90 to-amber-400/12 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                        <div className="flex items-center gap-3">
                          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/35 bg-amber-400/15 text-amber-300 shadow-[0_0_20px_-4px_rgba(251,191,36,0.65)]">
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 animate-[ping_2.8s_cubic-bezier(0,0,0.2,1)_infinite] rounded-xl bg-amber-300/20"
                            />
                            <Gift className="relative h-5 w-5" />
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-black leading-snug text-white sm:text-sm">
                              اجمع رصيدك كل أسبوع وافتح{' '}
                              <span className="bg-gradient-to-l from-amber-200 via-amber-300 to-yellow-200 bg-clip-text text-transparent">
                                كوبونَي 10 دراهم
                              </span>{' '}
                              من متجرنا
                            </p>

                            {/* 2 Milestone Stations Track: 10 DH -> 20 DH */}
                            <div
                              className="mt-2.5 flex items-center gap-2"
                              aria-hidden="true"
                            >
                              <span className="h-1.5 flex-1 rounded-full bg-gradient-to-l from-green-400 to-emerald-500/60 shadow-[0_0_8px_rgba(74,222,128,0.5)]" />
                              <span className="rounded-md border border-green-400/40 bg-green-500/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-green-300">
                                10 د.م
                              </span>
                              <span className="h-1.5 flex-1 rounded-full bg-gradient-to-l from-amber-300 to-green-400/70" />
                              <span className="rounded-md border border-amber-300/40 bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-200">
                                20 د.م
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <a
                        href={MOFIT_STORE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="متجر معداتك الرياضية MOFIT"
                        className="group relative inline-flex w-full cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-2xl border-b-[4px] border-green-700 bg-gradient-to-l from-emerald-500 via-green-500 to-green-400 px-6 py-4 font-black text-slate-950 shadow-[0_12px_34px_-8px_rgba(34,197,94,0.8)] transition-all duration-200 hover:-translate-y-[2px] hover:shadow-[0_18px_42px_-6px_rgba(34,197,94,0.95)] active:translate-y-[2px] active:border-b-2 lg:flex-col lg:gap-3.5 lg:rounded-3xl lg:border-b-[5px] lg:py-8 lg:active:border-b-[2px]"
                      >
                        {/* Light shimmer sweep on hover */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/45 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
                        />

                        {/* Pulsing discovery dot */}
                        <span
                          className="relative flex h-2.5 w-2.5 shrink-0 lg:absolute lg:left-4 lg:top-4"
                          aria-hidden="true"
                        >
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-slate-950/50" />
                          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-slate-950" />
                        </span>

                        {/* Bag icon with gentle zoom on hover */}
                        <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950/10 lg:h-16 lg:w-16 lg:rounded-2xl">
                          <ShoppingBag className="h-5 w-5 text-slate-950 transition-transform duration-200 group-hover:scale-110 lg:h-8 lg:w-8" />
                        </span>

                        <span className="relative z-10 flex items-center gap-1.5 text-sm font-black tracking-tight sm:text-[15px] lg:text-base">
                          <span>متجر معداتك الرياضية</span>
                          <span
                            aria-hidden="true"
                            className="inline-block transition-transform duration-200 group-hover:-translate-x-1"
                          >
                            ←
                          </span>
                        </span>
                      </a>
                    </div>
                  </div>

                  {/* Left Column (7 cols — Bento UserForm) */}
                  <div className="lg:col-span-7">
                    <UserForm
                      value={profile}
                      isGenerating={isGenerating}
                      onChange={setProfile}
                      onSubmit={() => {
                        if (!session) {
                          handleGuestFormSubmit();
                        } else {
                          void handleGenerateInitial();
                        }
                      }}
                    />
                  </div>
                </div>
              ) : (
                /* Step 4 (Logged-in): Program View — 100% unchanged */
                <ProgramView
                  program={program}
                  profile={profile}
                  completions={completions}
                  isGeneratingMonth={isGeneratingMonth}
                  onToggleDay={handleToggleDay}
                  onGenerateNextMonth={(m) => void handleGenerateNextMonth(m)}
                  onResetProgram={handleResetProgram}
                />
              )}

              {/* Minimal Footer */}
              <footer className="no-print mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-200 pb-6 pt-5 text-xs text-slate-500 sm:mt-10 sm:flex-row sm:pb-0">
                <a
                  href={MOFIT_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-bold text-slate-700 transition-colors hover:text-green-600"
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-green-600" />
                  <span>متجر MOFIT — معدات رياضية بأحسن الأثمنة في المغرب</span>
                </a>
                <p className="font-mono font-semibold text-slate-400">
                  MOFIT Performance System • 2026
                </p>
              </footer>
            </main>
          </div>

          {session && (
            <HealthReportModal
              isOpen={isHealthModalOpen}
              profile={profile}
              onClose={() => setIsHealthModalOpen(false)}
            />
          )}
        </div>
      )}
    </>
  );
}
