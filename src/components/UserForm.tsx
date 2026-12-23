import { Loader2 } from 'lucide-react';
import {
  GOAL_LABELS,
  LEVEL_LABELS,
  PROGRAM_TYPE_LABELS,
} from '../types/runz';
import type {
  Gender,
  ProgramType,
  SkillLevel,
  TrainingGoal,
  UserProfileInput,
} from '../types/runz';

interface UserFormProps {
  value: UserProfileInput;
  isGenerating: boolean;
  onChange: (next: UserProfileInput) => void;
  onSubmit: () => void;
}

export default function UserForm({
  value,
  isGenerating,
  onChange,
  onSubmit,
}: UserFormProps) {
  const update = <K extends keyof UserProfileInput>(
    key: K,
    val: UserProfileInput[K]
  ) => {
    onChange({ ...value, [key]: val });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="bento-card p-6 md:p-8"
    >
      <div className="mb-6 flex items-center gap-3">
        <span className="accent-bar" aria-hidden="true" />
        <div>
          <h2 className="font-display text-2xl font-black text-slate-950">
            محاكي RUNZ (المدخلات)
          </h2>
          <p className="text-xs text-slate-500">
            تغذي هذه البيانات محرك حمل التدريب وحسابات نبض القلب الفورية.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {/* 1) Gender toggle */}
        <div>
          <span className="mb-2 block text-xs font-bold text-slate-700">
            الجنس
          </span>
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">
            {([
              { id: 'male', label: 'ذكر' },
              { id: 'female', label: 'أنثى' },
            ] as Array<{ id: Gender; label: string }>).map((g) => {
              const active = value.gender === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => update('gender', g.id)}
                  className={`h-11 cursor-pointer rounded-xl text-sm font-bold transition-all ${
                    active
                      ? 'bg-slate-950 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2,3,4) Age, Weight, Height */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="runz-age"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              العمر
            </label>
            <input
              id="runz-age"
              type="number"
              min={12}
              max={90}
              required
              value={value.age}
              onChange={(e) => update('age', Number(e.target.value))}
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-base font-bold text-slate-950 tabular-nums focus:border-green-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="runz-weight"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              الوزن (كجم)
            </label>
            <input
              id="runz-weight"
              type="number"
              min={30}
              max={220}
              step={0.5}
              required
              value={value.weight}
              onChange={(e) => update('weight', Number(e.target.value))}
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-base font-bold text-slate-950 tabular-nums focus:border-green-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="runz-height"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              الطول (سم)
            </label>
            <input
              id="runz-height"
              type="number"
              min={120}
              max={230}
              required
              value={value.height}
              onChange={(e) => update('height', Number(e.target.value))}
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-base font-bold text-slate-950 tabular-nums focus:border-green-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* 5) Skill Level */}
        <div>
          <label
            htmlFor="runz-level"
            className="mb-1.5 block text-xs font-bold text-slate-700"
          >
            المستوى الحالي
          </label>
          <select
            id="runz-level"
            value={value.skillLevel}
            onChange={(e) => update('skillLevel', e.target.value as SkillLevel)}
            className="h-12 w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none"
          >
            {(Object.keys(LEVEL_LABELS) as SkillLevel[]).map((lvl) => (
              <option key={lvl} value={lvl}>
                {LEVEL_LABELS[lvl]}
              </option>
            ))}
          </select>
        </div>

        {/* 6) Training Goal — STRICTLY 3 GOALS ONLY */}
        <div>
          <label
            htmlFor="runz-goal"
            className="mb-1.5 block text-xs font-bold text-slate-700"
          >
            الهدف التدريبي
          </label>
          <select
            id="runz-goal"
            value={value.goal}
            onChange={(e) => update('goal', e.target.value as TrainingGoal)}
            className="h-12 w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none"
          >
            {(['fitness', 'weight_loss', 'race'] as TrainingGoal[]).map((g) => (
              <option key={g} value={g}>
                {GOAL_LABELS[g]}
              </option>
            ))}
          </select>
        </div>

        {/* 7) Program Type */}
        <div>
          <label
            htmlFor="runz-program-type"
            className="mb-1.5 block text-xs font-bold text-slate-700"
          >
            نوع وهيبة البرنامج
          </label>
          <select
            id="runz-program-type"
            value={value.programType}
            onChange={(e) => update('programType', e.target.value as ProgramType)}
            className="h-12 w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-950 focus:border-green-500 focus:bg-white focus:outline-none"
          >
            {(Object.keys(PROGRAM_TYPE_LABELS) as ProgramType[]).map((pt) => (
              <option key={pt} value={pt}>
                {PROGRAM_TYPE_LABELS[pt]}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={isGenerating}
          className="flex h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-2xl bg-slate-950 text-base font-black text-white shadow-lg transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-75"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-green-500" />
              <span>جارٍ استخراج البرنامج التدريبي...</span>
            </>
          ) : (
            <span>استخراج البرنامج التدريبي</span>
          )}
        </button>
      </div>
    </form>
  );
}
