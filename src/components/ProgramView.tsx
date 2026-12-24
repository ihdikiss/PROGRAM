import {
  ArrowLeft,
  Crown,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Printer,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { makeCompletionKey } from '../types/runz';
import type {
  CoachingProgram,
  GroundedTip,
  PlanType,
  SessionCompletionMap,
  UserProfileInput,
} from '../types/runz';
import WeekDisplay from './WeekDisplay';

interface ProgramViewProps {
  program: CoachingProgram;
  profile: UserProfileInput;
  planType: PlanType;
  isDemo: boolean;
  completions: SessionCompletionMap;
  isGeneratingMonth: boolean;
  onToggleDay: (monthNumber: number, weekNumber: number, dayName: string) => void;
  onGenerateNextMonth: (nextMonthNumber: number) => void;
  onResetProgram: () => void;
}

export default function ProgramView({
  program,
  profile,
  planType,
  isDemo,
  completions,
  isGeneratingMonth,
  onToggleDay,
  onGenerateNextMonth,
  onResetProgram,
}: ProgramViewProps) {
  const [activeMonthNumber, setActiveMonthNumber] = useState<number>(
    program.months[program.months.length - 1]?.month ?? 1
  );
  const [activeWeekNumber, setActiveWeekNumber] = useState<number>(1);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [groundedTip, setGroundedTip] = useState<GroundedTip | null>(null);

  useEffect(() => {
    const exists = program.months.some((m) => m.month === activeMonthNumber);
    if (!exists) {
      setActiveMonthNumber(program.months[0]?.month ?? 1);
      setActiveWeekNumber(1);
    }
  }, [program.months, activeMonthNumber]);

  const activeMonth =
    program.months.find((m) => m.month === activeMonthNumber) ??
    program.months[0];

  const getVisibleSessions = (sessions: typeof activeMonth.weeks[number]['sessions']) =>
    profile.programType === 'three_day_condensed'
      ? sessions.filter((s) => s.intensity !== 'rest')
      : sessions;

  const getWeekStats = (monthNum: number, weekIndex: number) => {
    const wk = activeMonth?.weeks[weekIndex];
    if (!wk) return { completed: 0, total: 0, pct: 0, required: 0 };
    const visible = getVisibleSessions(wk.sessions);
    const total = visible.length;
    // Strict boolean check — NEVER count false/cancelled keys!
    const completed = visible.filter(
      (s) => Boolean(completions[makeCompletionKey(monthNum, wk.week, s.day)]) === true
    ).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const required = Math.ceil(total * 0.7);
    return { completed, total, pct, required };
  };

  // Sequential week unlock: Week 1 always open; Week N opens ONLY when Week N-1 >= 70%
  const unlockedWeeks: boolean[] = activeMonth.weeks.map((_, idx) => {
    if (idx === 0) return true;
    const prev = getWeekStats(activeMonth.month, idx - 1);
    return prev.total > 0 && prev.completed >= prev.required;
  });

  const activeWeekIndex = Math.max(
    0,
    activeMonth.weeks.findIndex((w) => w.week === activeWeekNumber)
  );
  const effectiveWeekIndex = unlockedWeeks[activeWeekIndex] ? activeWeekIndex : 0;
  const activeWeek = activeMonth.weeks[effectiveWeekIndex] ?? activeMonth.weeks[0];

  const currentWeekStats = getWeekStats(activeMonth.month, effectiveWeekIndex);

  // Month progress strictly counting Boolean(completions[key]) === true
  const monthTotalSessions = activeMonth.weeks.reduce(
    (sum, wk) => sum + getVisibleSessions(wk.sessions).length,
    0
  );
  const monthCompletedSessions = activeMonth.weeks.reduce(
    (sum, wk) =>
      sum +
      getVisibleSessions(wk.sessions).filter(
        (s) =>
          Boolean(completions[makeCompletionKey(activeMonth.month, wk.week, s.day)]) ===
          true
      ).length,
    0
  );
  const monthPct =
    monthTotalSessions > 0
      ? Math.round((monthCompletedSessions / monthTotalSessions) * 100)
      : 0;

  const isFreePlan = planType === 'free' && !isDemo;
  const nextMonthNumber = program.months.length + 1;
  const canUnlockNextMonth = !isFreePlan && monthPct >= 75;
  const nextWeekIndex = effectiveWeekIndex + 1;
  const hasNextWeek = nextWeekIndex < activeMonth.weeks.length;
  const isNextWeekUnlocked = hasNextWeek && unlockedWeeks[nextWeekIndex];
  const daysRemainingForNextWeek = hasNextWeek
    ? Math.max(0, currentWeekStats.required - currentWeekStats.completed)
    : 0;

  const handleLoadGroundedTips = async () => {
    setResearchLoading(true);
    setResearchError(null);
    try {
      const res = await fetch('/api/gemini/research-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'تعذّر جلب التحديثات البحثية.');
      }
      setGroundedTip(data.tip as GroundedTip);
    } catch (err) {
      setResearchError(
        err instanceof Error ? err.message : 'تعذّر الاتصال بخدمة البحث.'
      );
    } finally {
      setResearchLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Program top bar */}
      <div className="bento-card flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-green-600">
            <span>البرنامج النشط</span>
            {planType === 'premium' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-green-800">
                <Crown className="h-3 w-3" /> مميز
              </span>
            )}
            {isDemo && (
              <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-green-400">
                وضع الأدمن التجريبي
              </span>
            )}
            {isFreePlan && (
              <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-slate-700">
                الباقة المجانية (الشهر الأول)
              </span>
            )}
          </div>
          <h2 className="font-display mt-1 text-2xl font-black text-slate-950 md:text-3xl">
            {program.title}
          </h2>
          <p className="mt-2 text-sm leading-7 text-slate-600">{program.overview}</p>
        </div>

        <div className="no-print flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-100"
          >
            <Printer className="h-4 w-4" />
            طباعة البرنامج
          </button>
          <button
            type="button"
            onClick={onResetProgram}
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-slate-950 px-4 text-xs font-bold text-white transition-colors hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" />
            توليد برنامج بديل
          </button>
        </div>
      </div>

      {/* 12-column Bento layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Main area (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {/* Month tabs & unlock next month button */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {program.months.map((m) => {
                const isSelected = m.month === activeMonth.month;
                return (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => {
                      setActiveMonthNumber(m.month);
                      setActiveWeekNumber(1);
                    }}
                    className={`cursor-pointer rounded-2xl px-4 py-2.5 text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-slate-950 text-white shadow-sm'
                        : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    الشهر {m.month}: {m.title}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!canUnlockNextMonth || isGeneratingMonth}
              onClick={() => onGenerateNextMonth(nextMonthNumber)}
              className={`inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-xs font-bold transition-all ${
                canUnlockNextMonth
                  ? 'cursor-pointer bg-green-500 text-black shadow-sm hover:bg-green-400'
                  : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
              }`}
            >
              {isGeneratingMonth ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  جارٍ توليد الشهر {nextMonthNumber}...
                </>
              ) : isFreePlan ? (
                <>
                  <Crown className="h-4 w-4" />
                  فتح هدف الشهر التالي (باقة مميزة)
                </>
              ) : canUnlockNextMonth ? (
                <>
                  فتح هدف الشهر التالي ({nextMonthNumber})
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  فتح الشهر التالي ({monthPct}% / 75%)
                </>
              )}
            </button>
          </div>

          {/* Sequential 4-week Stepper */}
          <div className="no-print bento-card p-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {activeMonth.weeks.map((wk, idx) => {
                const unlocked = unlockedWeeks[idx];
                const isSelected = activeWeek.week === wk.week;
                const stats = getWeekStats(activeMonth.month, idx);

                return (
                  <button
                    key={wk.week}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => unlocked && setActiveWeekNumber(wk.week)}
                    className={`flex flex-col items-start rounded-2xl border p-3.5 text-right transition-all ${
                      !unlocked
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100/80 text-slate-400'
                        : isSelected
                        ? 'cursor-pointer border-green-500 bg-slate-950 text-white shadow-md'
                        : 'cursor-pointer border-slate-200 bg-white text-slate-800 hover:border-green-500/60'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xs font-black">الأسبوع {wk.week}</span>
                      {!unlocked && <Lock className="h-3.5 w-3.5 text-slate-400" />}
                    </div>
                    <span className="mt-1 text-[11px] opacity-80">
                      {unlocked ? `${stats.pct}% مكتمل` : 'مقفل حالياً'}
                    </span>
                  </button>
                );
              })}
            </div>

            {hasNextWeek && (
              <div className="mt-4 flex flex-col gap-2 rounded-2xl bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-medium text-slate-600">
                  {isNextWeekUnlocked
                    ? `تم فتح الأسبوع ${activeMonth.weeks[nextWeekIndex].week} تلقائياً بعد إنجازك ≥ 70% من الأسبوع ${activeWeek.week}.`
                    : `يتبقى ${daysRemainingForNextWeek} ${
                        daysRemainingForNextWeek === 1 ? 'يوم' : 'أيام'
                      } لفتح الأسبوع ${activeMonth.weeks[nextWeekIndex].week} (شرط الإنجاز ≥ 70%).`}
                </p>

                {isNextWeekUnlocked && (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveWeekNumber(activeMonth.weeks[nextWeekIndex].week)
                    }
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-green-500 px-3.5 py-2 text-xs font-black text-black transition-colors hover:bg-green-400"
                  >
                    الانتقال للأسبوع {activeMonth.weeks[nextWeekIndex].week}
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ONLY the active selected week is rendered */}
          <WeekDisplay
            monthNumber={activeMonth.month}
            weekPlan={activeWeek}
            programType={profile.programType}
            skillLevel={profile.skillLevel}
            completions={completions}
            onToggleDay={onToggleDay}
          />
        </div>

        {/* Dark Sidebar (4 cols) */}
        <aside className="space-y-5 rounded-[2.5rem] bg-slate-900 p-6 text-white shadow-xl lg:col-span-4 lg:sticky lg:top-6">
          <div className="flex items-center gap-3">
            <span className="accent-bar" aria-hidden="true" />
            <h3 className="font-display text-xl font-black text-white">
              نظام الالتزام والتدرج
            </h3>
          </div>

          {/* Weekly Progress Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">نسبة إنجاز الأسبوع الحالي</span>
              <span className="font-mono font-bold text-green-400 tabular-nums">
                {currentWeekStats.pct}%
              </span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-green-400 transition-all duration-300"
                style={{ width: `${currentWeekStats.pct}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-400 tabular-nums">
              أنجزت {currentWeekStats.completed} من {currentWeekStats.total} أيام (70% تفتح الأسبوع التالي)
            </p>
          </div>

          {/* Monthly Progress Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">نسبة إنجاز الشهر الحالي</span>
              <span className="font-mono font-bold text-green-500 tabular-nums">
                {monthPct}%
              </span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-green-500 shadow-[0_0_12px_rgba(34,197,94,0.65)] transition-all duration-300"
                style={{ width: `${monthPct}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              {isFreePlan
                ? 'في الباقة المجانية يتاح الشهر الأول؛ الترقية للمميزة تفتح الأشهر المتتالية.'
                : 'بلوغ 75% يفتح زر توليد هدف الشهر التالي تلقائياً.'}
            </p>
          </div>

          {/* Safety Warnings / Technical tips */}
          <div className="space-y-3 border-t border-slate-800 pt-4">
            <h4 className="text-xs font-bold text-slate-300">
              نصائح فنية للمرحلة
            </h4>
            <ul className="space-y-2.5 text-xs leading-6 text-slate-300">
              {program.safetyWarnings.slice(0, 3).map((warning) => (
                <li key={warning} className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Intensity Legend */}
          <div className="space-y-2.5 border-t border-slate-800 pt-4">
            <h4 className="text-xs font-bold text-slate-300">
              دليل شدة الحصص
            </h4>
            <div className="space-y-2 text-xs text-slate-300">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
                <span>منخفض (تأسيس / حرق دهون: 60–70% MHR)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-orange-400" />
                <span>متوسط (تحمل هوائي: 70–80% MHR)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                <span>عالٍ / قمة (عتبة وسرعة: 81–90% MHR)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                <span>راحة / استشفاء عضلي</span>
              </div>
            </div>
          </div>

          {/* Optional Grounded Research Update */}
          <div className="no-print border-t border-slate-800 pt-4">
            <button
              type="button"
              disabled={researchLoading}
              onClick={() => void handleLoadGroundedTips()}
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950/60 text-xs font-bold text-green-400 transition-colors hover:border-green-500/60 hover:bg-slate-800 disabled:opacity-60"
            >
              {researchLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  جارٍ جلب التوصيات الحديثة...
                </>
              ) : (
                <>
                  <Globe className="h-3.5 w-3.5" />
                  تحديث توصيات الإحماء (Google Search)
                </>
              )}
            </button>

            {researchError && (
              <p className="mt-2 text-[11px] text-amber-300">{researchError}</p>
            )}

            {groundedTip && (
              <div className="mt-3 rounded-2xl border border-slate-800 bg-slate-950/80 p-3 text-xs leading-6 text-slate-300">
                <p className="whitespace-pre-line">{groundedTip.summary}</p>
                {groundedTip.sources.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2 border-t border-slate-800 pt-2">
                    {groundedTip.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-green-400 hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        {src.title || 'مصدر علمي'}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
