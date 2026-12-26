import { ArrowLeft, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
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

const NUMERIC_LIMITS = {
  age: { min: 12, max: 90, label: 'العمر (12–90)' },
  weight: { min: 30, max: 220, label: 'الوزن (30–220 كجم)' },
  height: { min: 120, max: 230, label: 'الطول (120–230 سم)' },
} as const;

type NumericField = keyof typeof NUMERIC_LIMITS;

function normalizeNumericText(raw: string, allowDecimal: boolean): string {
  const converted = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, '.');

  let cleaned = allowDecimal
    ? converted.replace(/[^0-9.]/g, '')
    : converted.replace(/[^0-9]/g, '');

  if (allowDecimal) {
    const firstDot = cleaned.indexOf('.');
    if (firstDot !== -1) {
      cleaned =
        cleaned.slice(0, firstDot + 1) +
        cleaned.slice(firstDot + 1).replace(/\./g, '');
    }
  }

  // Strip stuck leading zeros while allowing empty string and decimal "0."
  cleaned = cleaned.replace(/^0+(?=\d)/, '');
  return cleaned;
}

type SelectField = 'gender' | 'skillLevel' | 'goal' | 'programType';
type ValidatedField = NumericField | SelectField;

export default function UserForm({
  value,
  isGenerating,
  onChange,
  onSubmit,
}: UserFormProps) {
  const startsEmpty =
    value.age === 0 && value.weight === 0 && value.height === 0;

  const [drafts, setDrafts] = useState<Record<NumericField, string>>({
    age: value.age ? String(value.age) : '',
    weight: value.weight ? String(value.weight) : '',
    height: value.height ? String(value.height) : '',
  });
  const [selectedGender, setSelectedGender] = useState<Gender | ''>(
    startsEmpty ? '' : value.gender
  );
  const [selectedLevel, setSelectedLevel] = useState<SkillLevel | ''>(
    startsEmpty ? '' : value.skillLevel
  );
  const [selectedGoal, setSelectedGoal] = useState<TrainingGoal | ''>(
    startsEmpty ? '' : value.goal
  );
  const [selectedProgramType, setSelectedProgramType] = useState<
    ProgramType | ''
  >(startsEmpty ? '' : value.programType);

  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<ValidatedField, string>>
  >({});

  // Sync draft text & selections only when a real profile is loaded externally (e.g. from DB)
  useEffect(() => {
    const hasLoadedProfile =
      value.age > 0 && value.weight > 0 && value.height > 0;

    setDrafts((prev) => {
      const next = { ...prev };
      let changed = false;
      (['age', 'weight', 'height'] as NumericField[]).forEach((field) => {
        const parsed = prev[field] === '' ? NaN : Number(prev[field]);
        if (
          parsed !== value[field] &&
          !(prev[field] === '' && value[field] === 0)
        ) {
          next[field] = value[field] ? String(value[field]) : '';
          changed = true;
        }
      });
      return changed ? next : prev;
    });

    if (hasLoadedProfile) {
      setSelectedGender(value.gender);
      setSelectedLevel(value.skillLevel);
      setSelectedGoal(value.goal);
      setSelectedProgramType(value.programType);
    }
  }, [
    value.age,
    value.weight,
    value.height,
    value.gender,
    value.skillLevel,
    value.goal,
    value.programType,
  ]);

  const update = <K extends keyof UserProfileInput>(
    key: K,
    val: UserProfileInput[K]
  ) => {
    onChange({ ...value, [key]: val });
  };

  const handleNumericChange = (
    field: NumericField,
    raw: string,
    allowDecimal: boolean
  ) => {
    const cleaned = normalizeNumericText(raw, allowDecimal);
    setDrafts((prev) => ({ ...prev, [field]: cleaned }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));

    if (cleaned === '' || cleaned === '.') {
      update(field, 0);
      return;
    }

    const num = Number(cleaned);
    if (Number.isFinite(num) && num > 0) {
      update(field, num);
    }
  };

  const handleNumericBlur = (field: NumericField) => {
    const raw = drafts[field].trim();
    if (!raw || raw === '.') {
      setFieldErrors((prev) => ({ ...prev, [field]: 'هذا الحقل مطلوب' }));
      return;
    }
    const num = Number(raw);
    const { min, max, label } = NUMERIC_LIMITS[field];
    if (!Number.isFinite(num) || num < min || num > max) {
      setFieldErrors((prev) => ({ ...prev, [field]: `أدخل قيمة ضمن ${label}` }));
      return;
    }
    const normalized = String(num);
    setDrafts((prev) => ({ ...prev, [field]: normalized }));
    update(field, num);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Partial<Record<ValidatedField, string>> = {};
    const parsedProfile = { ...value };

    if (!selectedGender) {
      errors.gender = 'اختر الجنس';
    } else {
      parsedProfile.gender = selectedGender;
    }

    (['age', 'weight', 'height'] as NumericField[]).forEach((field) => {
      const raw = drafts[field].trim();
      const { min, max, label } = NUMERIC_LIMITS[field];
      if (!raw || raw === '.') {
        errors[field] = 'هذا الحقل مطلوب';
        return;
      }
      const num = Number(raw);
      if (!Number.isFinite(num) || num < min || num > max) {
        errors[field] = `أدخل قيمة ضمن ${label}`;
      } else {
        parsedProfile[field] = num;
      }
    });

    if (!selectedLevel) {
      errors.skillLevel = 'اختر مستواك الحالي';
    } else {
      parsedProfile.skillLevel = selectedLevel;
    }

    if (!selectedGoal) {
      errors.goal = 'اختر هدفك التدريبي';
    } else {
      parsedProfile.goal = selectedGoal;
    }

    if (!selectedProgramType) {
      errors.programType = 'اختر نوع البرنامج';
    } else {
      parsedProfile.programType = selectedProgramType;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstBadNumeric = (['age', 'weight', 'height'] as NumericField[]).find(
        (f) => errors[f]
      );
      if (firstBadNumeric) {
        document.getElementById(`runz-${firstBadNumeric}`)?.focus();
      } else if (errors.skillLevel) {
        document.getElementById('runz-level')?.focus();
      } else if (errors.goal) {
        document.getElementById('runz-goal')?.focus();
      } else if (errors.programType) {
        document.getElementById('runz-program-type')?.focus();
      }
      return;
    }

    setFieldErrors({});
    onChange(parsedProfile);
    onSubmit();
  };

  const inputBaseClass = (hasError: boolean) =>
    `h-12 w-full rounded-xl border bg-slate-50 px-2.5 text-center font-mono text-base font-bold text-slate-950 tabular-nums transition-all placeholder:font-sans placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 sm:px-3 ${
      hasError
        ? 'border-red-400 ring-1 ring-red-300 focus:border-red-500 focus:ring-red-200'
        : 'border-slate-300 focus:border-green-500 focus:ring-green-500/20'
    }`;

  const selectBaseClass = (hasError: boolean, isEmpty: boolean) =>
    `h-12 w-full cursor-pointer rounded-xl border bg-slate-50 px-3.5 text-sm font-semibold transition-all focus:bg-white focus:outline-none focus:ring-2 ${
      isEmpty ? 'text-slate-400' : 'text-slate-950'
    } ${
      hasError
        ? 'border-red-400 ring-1 ring-red-300 focus:border-red-500 focus:ring-red-200'
        : 'border-slate-300 focus:border-green-500 focus:ring-green-500/20'
    }`;

  return (
    <form
      onSubmit={handleFormSubmit}
      noValidate
      className="bento-card p-4 sm:p-6 md:p-8"
    >
      <div className="mb-5 flex items-center gap-3">
        <span className="accent-bar" aria-hidden="true" />
        <div>
          <h2 className="font-display text-xl font-black text-slate-950 sm:text-2xl">
            بياناتك التدريبية
          </h2>
          <p className="text-xs text-slate-500">
            أدخل قياساتك لبناء خطة مناسبة لك فوراً.
          </p>
        </div>
      </div>

      <div className="space-y-4 sm:space-y-5">
        {/* 1) Gender toggle */}
        <div>
          <span className="mb-1.5 block text-xs font-bold text-slate-700">
            الجنس
          </span>
          <div
            className={`grid grid-cols-2 gap-2 rounded-2xl border p-1.5 ${
              fieldErrors.gender
                ? 'border-red-400 bg-red-50/40'
                : 'border-slate-200 bg-slate-100'
            }`}
          >
            {([
              { id: 'male', label: 'ذكر' },
              { id: 'female', label: 'أنثى' },
            ] as Array<{ id: Gender; label: string }>).map((g) => {
              const active = selectedGender === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setSelectedGender(g.id);
                    setFieldErrors((prev) => ({ ...prev, gender: undefined }));
                    update('gender', g.id);
                  }}
                  className={`min-h-[44px] cursor-pointer rounded-xl text-sm font-black transition-all active:scale-[0.98] ${
                    active
                      ? 'border-b-2 border-slate-950 bg-slate-900 text-white shadow-md'
                      : 'bg-white/60 text-slate-600 hover:bg-white hover:text-slate-950'
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
          {fieldErrors.gender && (
            <p className="mt-1 text-[11px] font-semibold text-red-600">
              {fieldErrors.gender}
            </p>
          )}
        </div>

        {/* 2,3,4) Age, Weight, Height — empty string draft inputs */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <div>
            <label
              htmlFor="runz-age"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              العمر
            </label>
            <input
              id="runz-age"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="مثال: 25"
              value={drafts.age}
              onChange={(e) => handleNumericChange('age', e.target.value, false)}
              onBlur={() => handleNumericBlur('age')}
              aria-invalid={Boolean(fieldErrors.age)}
              className={inputBaseClass(Boolean(fieldErrors.age))}
            />
            {fieldErrors.age && (
              <p className="mt-1 text-[11px] font-semibold text-red-600">
                {fieldErrors.age}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="runz-weight"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              الوزن <span className="font-normal text-slate-500">(كجم)</span>
            </label>
            <input
              id="runz-weight"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="مثال: 70"
              value={drafts.weight}
              onChange={(e) =>
                handleNumericChange('weight', e.target.value, true)
              }
              onBlur={() => handleNumericBlur('weight')}
              aria-invalid={Boolean(fieldErrors.weight)}
              className={inputBaseClass(Boolean(fieldErrors.weight))}
            />
            {fieldErrors.weight && (
              <p className="mt-1 text-[11px] font-semibold text-red-600">
                {fieldErrors.weight}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="runz-height"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              الطول <span className="font-normal text-slate-500">(سم)</span>
            </label>
            <input
              id="runz-height"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="مثال: 175"
              value={drafts.height}
              onChange={(e) =>
                handleNumericChange('height', e.target.value, false)
              }
              onBlur={() => handleNumericBlur('height')}
              aria-invalid={Boolean(fieldErrors.height)}
              className={inputBaseClass(Boolean(fieldErrors.height))}
            />
            {fieldErrors.height && (
              <p className="mt-1 text-[11px] font-semibold text-red-600">
                {fieldErrors.height}
              </p>
            )}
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
            value={selectedLevel}
            onChange={(e) => {
              const next = e.target.value as SkillLevel | '';
              setSelectedLevel(next);
              setFieldErrors((prev) => ({ ...prev, skillLevel: undefined }));
              if (next) update('skillLevel', next);
            }}
            aria-invalid={Boolean(fieldErrors.skillLevel)}
            className={selectBaseClass(
              Boolean(fieldErrors.skillLevel),
              !selectedLevel
            )}
          >
            <option value="" disabled>
              اختر مستواك الحالي...
            </option>
            {(Object.keys(LEVEL_LABELS) as SkillLevel[]).map((lvl) => (
              <option key={lvl} value={lvl} className="text-slate-950">
                {LEVEL_LABELS[lvl]}
              </option>
            ))}
          </select>
          {fieldErrors.skillLevel && (
            <p className="mt-1 text-[11px] font-semibold text-red-600">
              {fieldErrors.skillLevel}
            </p>
          )}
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
            value={selectedGoal}
            onChange={(e) => {
              const next = e.target.value as TrainingGoal | '';
              setSelectedGoal(next);
              setFieldErrors((prev) => ({ ...prev, goal: undefined }));
              if (next) update('goal', next);
            }}
            aria-invalid={Boolean(fieldErrors.goal)}
            className={selectBaseClass(
              Boolean(fieldErrors.goal),
              !selectedGoal
            )}
          >
            <option value="" disabled>
              اختر هدفك التدريبي...
            </option>
            {(['fitness', 'weight_loss', 'race'] as TrainingGoal[]).map((g) => (
              <option key={g} value={g} className="text-slate-950">
                {GOAL_LABELS[g]}
              </option>
            ))}
          </select>
          {fieldErrors.goal && (
            <p className="mt-1 text-[11px] font-semibold text-red-600">
              {fieldErrors.goal}
            </p>
          )}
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
            value={selectedProgramType}
            onChange={(e) => {
              const next = e.target.value as ProgramType | '';
              setSelectedProgramType(next);
              setFieldErrors((prev) => ({ ...prev, programType: undefined }));
              if (next) update('programType', next);
            }}
            aria-invalid={Boolean(fieldErrors.programType)}
            className={selectBaseClass(
              Boolean(fieldErrors.programType),
              !selectedProgramType
            )}
          >
            <option value="" disabled>
              اختر نوع البرنامج...
            </option>
            {(Object.keys(PROGRAM_TYPE_LABELS) as ProgramType[]).map((pt) => (
              <option key={pt} value={pt} className="text-slate-950">
                {PROGRAM_TYPE_LABELS[pt]}
              </option>
            ))}
          </select>
          {fieldErrors.programType && (
            <p className="mt-1 text-[11px] font-semibold text-red-600">
              {fieldErrors.programType}
            </p>
          )}
        </div>

        {/* Tactile primary submit CTA */}
        <button
          type="submit"
          disabled={isGenerating}
          className="flex h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-b-4 border-green-700 bg-green-500 text-base font-black text-slate-950 shadow-lg shadow-green-500/30 transition-all duration-150 hover:bg-green-400 active:translate-y-[2px] active:border-b-2 active:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-slate-900" />
              <span>جارٍ تجهيز برنامجك التدريبي...</span>
            </>
          ) : (
            <>
              <span>استخراج البرنامج التدريبي</span>
              <ArrowLeft className="h-5 w-5" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
