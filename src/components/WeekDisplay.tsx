import { Activity, CheckCircle2, Clock, Flame, Target } from 'lucide-react';
import { getTuesdayGymSpec } from '../lib/allawiEngine';
import { makeCompletionKey } from '../types/runz';
import type {
  IntensityLevel,
  ProgramType,
  SessionCompletionMap,
  SkillLevel,
  WeeklyPlan,
} from '../types/runz';
import StrengthExercisesList from './StrengthExercisesList';

interface WeekDisplayProps {
  monthNumber: number;
  weekPlan: WeeklyPlan;
  programType?: ProgramType;
  skillLevel?: SkillLevel;
  completions: SessionCompletionMap;
  onToggleDay: (monthNumber: number, weekNumber: number, dayName: string) => void;
}

const INTENSITY_STYLES: Record<
  IntensityLevel,
  { label: string; badge: string; dot: string }
> = {
  low: {
    label: 'حمل منخفض',
    badge: 'bg-green-100 text-green-800 border-green-200',
    dot: 'bg-green-500',
  },
  medium: {
    label: 'حمل متوسط',
    badge: 'bg-orange-100 text-orange-800 border-orange-200',
    dot: 'bg-orange-400',
  },
  high: {
    label: 'حمل عالٍ',
    badge: 'bg-red-100 text-red-800 border-red-200',
    dot: 'bg-red-500',
  },
  rest: {
    label: 'راحة / استشفاء',
    badge: 'bg-slate-200/80 text-slate-700 border-slate-300',
    dot: 'bg-slate-400',
  },
};

export default function WeekDisplay({
  monthNumber,
  weekPlan,
  programType,
  skillLevel = 'intermediate',
  completions,
  onToggleDay,
}: WeekDisplayProps) {
  const visibleSessions =
    programType === 'three_day_condensed'
      ? weekPlan.sessions.filter((s) => s.intensity !== 'rest')
      : weekPlan.sessions;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-1 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold text-green-600">
            الأسبوع {weekPlan.week} · الشهر {monthNumber}
          </p>
          <h3 className="font-display text-xl font-black text-slate-950">
            {weekPlan.focus}
          </h3>
        </div>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          {programType === 'three_day_condensed' || visibleSessions.length === 3
            ? `أيام التدريب: ${visibleSessions.length} أيام فقط`
            : `عدد أيام الأسبوع: ${visibleSessions.length} أيام`}
        </span>
      </div>

      {/* Wide 2-column grid showing training day instructions clearly */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {visibleSessions.map((session) => {
          const key = makeCompletionKey(monthNumber, weekPlan.week, session.day);
          const isCompleted = Boolean(completions[key]) === true;
          const style = INTENSITY_STYLES[session.intensity] ?? INTENSITY_STYLES.low;

          return (
            <article
              key={key}
              className={`bento-card flex flex-col gap-4 p-5 transition-all ${
                isCompleted ? 'ring-2 ring-green-500/60' : ''
              }`}
            >
              {/* 1) Card header: Day, Intensity, Duration, Complete Button */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-slate-950 px-2.5 py-1 text-xs font-bold text-white">
                    {session.day}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${style.badge}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                    {style.label}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 tabular-nums">
                    <Clock className="h-3.5 w-3.5" />
                    {session.duration}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onToggleDay(monthNumber, weekPlan.week, session.day)
                  }
                  className={`no-print inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    isCompleted
                      ? 'bg-green-500 text-black hover:bg-green-400'
                      : 'bg-slate-900 text-white hover:bg-slate-700'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isCompleted ? 'تم الإنجاز' : 'إتمام اليوم'}
                </button>
              </div>

              {/* 2) Activity Title + Type + Prominent sessionGoal box */}
              <div>
                <h4 className="font-display text-lg font-black text-slate-950">
                  {session.activity}
                </h4>
                <p className="text-xs font-medium text-slate-500">{session.type}</p>

                <div className="mt-3 rounded-2xl border border-green-200 bg-green-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-black text-green-800">
                    <Target className="h-3.5 w-3.5 shrink-0" />
                    هدف اليوم:
                  </p>
                  <p className="mt-1 text-xs leading-6 text-slate-800">
                    {session.sessionGoal || session.description}
                  </p>
                </div>
              </div>

              {/* 3) Section 1: Initial Warmup */}
              <div className="rounded-2xl border border-amber-200/70 bg-amber-50/70 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-black text-amber-900">
                  <Flame className="h-4 w-4 shrink-0 text-amber-600" />
                  1. التسخينات الأولية
                </p>
                <p className="mt-1.5 text-xs leading-6 text-slate-800">
                  {session.warmup}
                </p>
              </div>

              {/* 4) Section 2: Main Workout / Strength Exercises */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5">
                {(() => {
                  const isStrengthSession =
                    (session.exercises && session.exercises.length > 0) ||
                    (session.day === 'الثلاثاء' &&
                      (session.activity.includes('جيم') ||
                        session.activity.includes('تقوية') ||
                        session.type.includes('عضلي')));

                  if (isStrengthSession) {
                    const spec = getTuesdayGymSpec(skillLevel, weekPlan.week, false);
                    const list =
                      session.exercises && session.exercises.length > 0
                        ? session.exercises
                        : spec.exercises;

                    return (
                      <>
                        <p className="mb-2.5 flex items-center gap-1.5 text-xs font-black text-slate-900">
                          <Activity className="h-4 w-4 shrink-0 text-green-600" />
                          2. التمارين الأساسية (اضغط «الصورة» لشرح الحركة)
                        </p>
                        <StrengthExercisesList
                          exercises={list}
                          loadNote={spec.loadGuidance}
                        />
                      </>
                    );
                  }

                  return (
                    <>
                      <p className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                        <Activity className="h-4 w-4 shrink-0 text-green-600" />
                        2. الهدف الأساسي من الحصة
                      </p>
                      <p className="mt-1.5 text-xs leading-6 text-slate-700 whitespace-pre-line">
                        {session.mainWorkout || session.description}
                      </p>
                    </>
                  );
                })()}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
