import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import HealthReportModal from './components/HealthReportModal';
import LandingPage from './components/LandingPage';
import ProgramView from './components/ProgramView';
import UserForm from './components/UserForm';
import {
  generateDemoInitialProgram,
  generateDemoMonth,
} from './lib/demoProgramGenerator';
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

const DEMO_SESSION_KEY = 'RUNZ_DEMO_SESSION';
const DEMO_PROGRAM_KEY = 'RUNZ_DEMO_PROGRAM';
const DEMO_COMPLETIONS_KEY = 'RUNZ_DEMO_COMPLETIONS';
const DEMO_PROFILE_KEY = 'RUNZ_DEMO_PROFILE';

const DEFAULT_PROFILE: UserProfileInput = {
  gender: 'male',
  age: 29,
  weight: 78,
  height: 175,
  skillLevel: 'beginner',
  goal: 'fitness',
  programType: 'weekly_full',
};

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [initializing, setInitializing] = useState(true);

  const [profile, setProfile] = useState<UserProfileInput>(DEFAULT_PROFILE);
  const [program, setProgram] = useState<CoachingProgram | null>(null);
  const [programId, setProgramId] = useState<string | null>(null);
  const [completions, setCompletions] = useState<SessionCompletionMap>({});

  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingMonth, setIsGeneratingMonth] = useState(false);
  const [isHealthModalOpen, setIsHealthModalOpen] = useState(false);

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

  // Hydrate demo session or Supabase session on boot
  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      const demoSession = safeReadJson<AuthSession>(DEMO_SESSION_KEY);
      if (demoSession && demoSession.isDemo) {
        if (!mounted) return;
        setSession(demoSession);
        const savedDemoProfile = safeReadJson<UserProfileInput>(DEMO_PROFILE_KEY);
        if (savedDemoProfile) setProfile(savedDemoProfile);
        const savedDemoProgram = safeReadJson<CoachingProgram>(DEMO_PROGRAM_KEY);
        if (savedDemoProgram) setProgram(savedDemoProgram);
        const savedDemoCompletions =
          safeReadJson<SessionCompletionMap>(DEMO_COMPLETIONS_KEY);
        if (savedDemoCompletions) setCompletions(savedDemoCompletions);
        setInitializing(false);
        return;
      }

      if (supabase) {
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user;
        if (user && mounted) {
          let username =
            (user.user_metadata?.username as string | undefined) ||
            user.email?.split('@')[0] ||
            'العداء';
          let planType: AuthSession['planType'] =
            user.user_metadata?.registration_type === 'premium'
              ? 'premium'
              : 'free';

          const { data: profileRow } = await supabase
            .from('profiles')
            .select('username, plan_type, phone')
            .eq('id', user.id)
            .maybeSingle();

          if (profileRow) {
            if (profileRow.username) username = profileRow.username;
            if (
              profileRow.plan_type === 'premium' ||
              profileRow.plan_type === 'admin_demo' ||
              profileRow.plan_type === 'free'
            ) {
              planType = profileRow.plan_type;
            }
          }

          const hydrated: AuthSession = {
            userId: user.id,
            username,
            email: user.email ?? '',
            phone: profileRow?.phone ?? (user.user_metadata?.phone as string | undefined),
            planType,
            isDemo: false,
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

  // Load saved user data right after normal login
  const handleLoginSuccess = async (nextSession: AuthSession) => {
    setSession(nextSession);
    setBanner(null);
    triggerWelcome(nextSession.username);

    if (!nextSession.isDemo && supabase) {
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

  const handleEnterDemo = () => {
    const demoSession: AuthSession = {
      userId: 'admin-demo-local',
      username: 'الأدمن',
      email: 'demo@runz.local',
      planType: 'admin_demo',
      isDemo: true,
    };
    window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(demoSession));
    setSession(demoSession);
    setBanner(null);

    const savedDemoProfile = safeReadJson<UserProfileInput>(DEMO_PROFILE_KEY);
    if (savedDemoProfile) setProfile(savedDemoProfile);
    const savedDemoProgram = safeReadJson<CoachingProgram>(DEMO_PROGRAM_KEY);
    if (savedDemoProgram) setProgram(savedDemoProgram);
    const savedDemoCompletions =
      safeReadJson<SessionCompletionMap>(DEMO_COMPLETIONS_KEY);
    if (savedDemoCompletions) setCompletions(savedDemoCompletions);

    triggerWelcome(demoSession.username);
  };

  const handleLogout = async () => {
    if (session?.isDemo) {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
    } else if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProgram(null);
    setProgramId(null);
    setCompletions({});
    setWelcomeText(null);
    setBanner(null);
  };

  const handleGenerateInitial = async () => {
    if (!session) return;
    setIsGenerating(true);
    setBanner(null);

    try {
      let generated: CoachingProgram;

      if (session.isDemo) {
        generated = generateDemoInitialProgram(profile);
        window.localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(profile));
        window.localStorage.setItem(DEMO_PROGRAM_KEY, JSON.stringify(generated));
        window.localStorage.setItem(DEMO_COMPLETIONS_KEY, JSON.stringify({}));
        setProgramId('demo-program-1');
      } else {
        const res = await fetch('/api/gemini/generate-initial', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profile }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'تعذّر توليد البرنامج التدريبي.');
        }
        generated = data.program as CoachingProgram;

        await upsertAthleteProfile(session.userId, profile);
        const newId = await saveNewActiveProgram(session.userId, generated);
        setProgramId(newId);
      }

      setProgram(generated);
      setCompletions({});
      setBanner({
        type: 'success',
        text: 'تم استخراج البرنامج العلمي بنجاح بناءً على أسس حمل التدريب للدكتور علاوي.',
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

  const handleGenerateNextMonth = async (nextMonthNumber: number) => {
    if (!session || !program) return;
    setIsGeneratingMonth(true);
    setBanner(null);

    try {
      let nextMonth: MonthlyPlan;
      const previousTitle = program.months[program.months.length - 1]?.title;

      if (session.isDemo) {
        nextMonth = generateDemoMonth(profile, nextMonthNumber);
      } else {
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
        nextMonth = data.month as MonthlyPlan;
      }

      const updatedProgram: CoachingProgram = {
        ...program,
        months: [...program.months, nextMonth],
      };

      setProgram(updatedProgram);

      if (session.isDemo) {
        window.localStorage.setItem(
          DEMO_PROGRAM_KEY,
          JSON.stringify(updatedProgram)
        );
      } else if (programId) {
        await updateActiveProgramJson(programId, session.userId, updatedProgram);
      }

      setBanner({
        type: 'success',
        text: `تم فتح هدف الشهر ${nextMonthNumber} بنجاح وفق التدرج الصاعد (+5 دقائق للأساس).`,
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

    if (session.isDemo) {
      window.localStorage.setItem(DEMO_COMPLETIONS_KEY, JSON.stringify(updated));
    } else if (programId) {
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
    if (session?.isDemo) {
      window.localStorage.removeItem(DEMO_PROGRAM_KEY);
      window.localStorage.removeItem(DEMO_COMPLETIONS_KEY);
    }
  };

  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <div className="text-center">
          <p className="font-display text-4xl font-black italic tracking-tighter">
            RUNZ<span className="text-green-500">.ENGINE</span>
          </p>
          <p className="mt-2 text-xs text-slate-400">جارٍ تهيئة المحرك العلمي...</p>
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

      {!session ? (
        <LandingPage
          onLoginSuccess={(s) => void handleLoginSuccess(s)}
          onEnterDemo={handleEnterDemo}
        />
      ) : (
        <div className="min-h-screen bg-slate-100 px-3 py-6 sm:px-6 md:py-10">
          <div className="mx-auto max-w-6xl rounded-[2.5rem] border-[10px] border-slate-200 bg-slate-50 p-6 shadow-2xl md:p-10">
            {/* Header */}
            <header className="no-print mb-8 flex flex-col gap-5 border-b border-slate-200 pb-6 md:flex-row md:items-center md:justify-between">
              <div>
                <h1 className="font-display text-4xl font-black italic tracking-tighter text-slate-950 sm:text-5xl">
                  RUNZ<span className="text-green-500">.ENGINE</span>
                </h1>
                <p className="mt-1.5 text-xs font-medium text-slate-600 sm:text-sm">
                  المحرك التدريبي العلمي القائم على أسس &quot;حمل التدريب&quot; للدكتور علاوي
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsHealthModalOpen(true)}
                  className="inline-flex h-11 cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-900 shadow-sm transition-colors hover:border-green-500/60"
                >
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-green-500" />
                  <span>Status: Online · تقرير الجاهزية والوقاية</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  aria-label="تسجيل الخروج"
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-2xl bg-slate-950 px-4 text-xs font-bold text-white transition-colors hover:bg-slate-800"
                >
                  <LogOut className="h-4 w-4" />
                  <span>خروج</span>
                </button>
              </div>
            </header>

            {/* Inline status banner (No window.alert) */}
            {banner && (
              <div
                role={banner.type === 'error' ? 'alert' : 'status'}
                className={`no-print mb-6 flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium ${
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
                  className="shrink-0 cursor-pointer opacity-70 hover:opacity-100"
                  aria-label="إغلاق الرسالة"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Main content: 12-col Input Simulator OR ProgramView */}
            {!program ? (
              <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
                {/* Right Column (5 cols — Dark Card) */}
                <div className="relative flex flex-col justify-between overflow-hidden rounded-[2.5rem] bg-slate-950 p-8 text-white shadow-xl lg:col-span-5">
                  <div
                    className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-green-500/25 blur-[90px]"
                    aria-hidden="true"
                  />

                  <div className="relative z-10">
                    <span className="inline-block rounded-full border border-green-500/30 bg-green-500/10 px-3.5 py-1 text-xs font-bold text-green-400">
                      خوارزمية محاكاة الأحمال
                    </span>

                    <h2 className="font-display mt-6 text-3xl font-black italic uppercase leading-tight tracking-tighter sm:text-4xl">
                      <span className="block text-white">RUN YOUR DATA</span>
                      <span className="block text-green-500">SCIENTIFICALLY</span>
                    </h2>

                    <p className="mt-4 text-sm leading-7 text-slate-400">
                      نحن نطبق آلياً قواعد التموج (3:1) بناءً على الفصل الرابع من مرجع د. علاوي لضمان أقصى كفاءة فسيولوجية.
                    </p>
                  </div>

                  <div className="relative z-10 mt-10 border-t border-slate-800 pt-5">
                    <p className="text-lg tracking-widest" aria-hidden="true">
                      ⚪🟢🟢
                    </p>
                    <p className="mt-1 font-mono text-xs font-bold uppercase tracking-widest text-slate-400">
                      RUNZ PERFORMANCE SYSTEM
                    </p>
                  </div>
                </div>

                {/* Left Column (7 cols — Bento UserForm) */}
                <div className="lg:col-span-7">
                  <UserForm
                    value={profile}
                    isGenerating={isGenerating}
                    onChange={setProfile}
                    onSubmit={() => void handleGenerateInitial()}
                  />
                </div>
              </div>
            ) : (
              <ProgramView
                program={program}
                profile={profile}
                planType={session.planType}
                isDemo={session.isDemo}
                completions={completions}
                isGeneratingMonth={isGeneratingMonth}
                onToggleDay={handleToggleDay}
                onGenerateNextMonth={(m) => void handleGenerateNextMonth(m)}
                onResetProgram={handleResetProgram}
              />
            )}

            {/* Footer */}
            <footer className="no-print mt-10 flex flex-col items-center justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row">
              <p className="font-medium">
                المرجع: &quot;علم التدريب الرياضي&quot; - د. محمد حسن علاوي
              </p>
              <p className="font-mono font-semibold text-slate-400">
                Powered by Allawi.AI Logic Layer • 2026
              </p>
            </footer>
          </div>

          <HealthReportModal
            isOpen={isHealthModalOpen}
            profile={profile}
            onClose={() => setIsHealthModalOpen(false)}
            onConfirmReady={() =>
              setBanner({
                type: 'success',
                text: 'تم تأكيد جاهزيتك الطبية والبدنية. يمكنك الآن متابعة التطبيقات بالتدرج الموصى به.',
              })
            }
          />
        </div>
      )}
    </>
  );
}
