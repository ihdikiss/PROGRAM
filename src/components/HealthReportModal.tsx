import { Activity, AlertTriangle, HeartPulse, Scale, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import {
  assessInjuryRisk,
  calculateBmi,
  calculateHrZones,
  calculateMhr,
  getGoalAdvice,
} from '../lib/allawiEngine';
import type { UserProfileInput } from '../types/runz';

interface HealthReportModalProps {
  isOpen: boolean;
  profile: UserProfileInput;
  onClose: () => void;
  onConfirmReady: () => void;
}

export default function HealthReportModal({
  isOpen,
  profile,
  onClose,
  onConfirmReady,
}: HealthReportModalProps) {
  // All hooks declared strictly BEFORE conditional return
  const [acknowledged, setAcknowledged] = useState(false);

  if (!isOpen) return null;

  const bmiData = calculateBmi(profile.weight, profile.height);
  const mhr = calculateMhr(profile.age);
  const zones = calculateHrZones(mhr);
  const risk = assessInjuryRisk(bmiData.bmi, profile.age);
  const goalAdvice = getGoalAdvice(profile.goal, zones);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="health-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-[2.5rem] border border-slate-800 bg-slate-900 text-white shadow-2xl">
        {/* Red to Amber Gradient Header */}
        <div className="flex items-start justify-between gap-4 bg-gradient-to-l from-amber-600 to-red-600 px-6 py-6 sm:px-8">
          <div>
            <p className="text-xs font-bold tracking-wider text-white/85">
              Medical Clearance & Dynamic Physiology Monitor
            </p>
            <h2
              id="health-modal-title"
              className="font-display mt-1 text-2xl font-black text-white sm:text-3xl"
            >
              لوحة الجاهزية الطبية والبدنية
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-black/25 px-3 text-xs font-bold text-white transition-colors hover:bg-black/40"
          >
            إغلاق
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          {/* 3 Dynamic Physiology Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* 1) BMI Card */}
            <div className="rounded-3xl border border-slate-800 bg-slate-950/70 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                <Scale className="h-4 w-4 text-green-400" />
                <span>مؤشر كتلة الجسم (BMI)</span>
              </div>
              <p className="mt-3 font-mono text-3xl font-black text-white tabular-nums">
                {bmiData.bmi}
              </p>
              <p className="mt-1 text-xs font-bold text-green-400">
                التصنيف: {bmiData.category}
              </p>
              <p className="mt-3 border-t border-slate-800 pt-2.5 text-[11px] leading-5 text-slate-400 tabular-nums">
                الوزن المثالي للعداء: {bmiData.idealWeightMin} – {bmiData.idealWeightMax} كجم
              </p>
            </div>

            {/* 2) Target HR Card */}
            <div className="rounded-3xl border border-slate-800 bg-slate-950/70 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                <HeartPulse className="h-4 w-4 text-orange-400" />
                <span>النطاق والنبض المستهدف</span>
              </div>
              <p className="mt-3 font-mono text-3xl font-black text-white tabular-nums">
                {mhr} <span className="text-xs font-medium text-slate-400">نبضة/د</span>
              </p>
              <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-2.5 text-[11px] text-slate-300 tabular-nums">
                <p>
                  حرق الدهون (60–70%):{' '}
                  <span className="font-mono font-bold text-green-400">
                    {zones.zone2Low}–{zones.zone2High}
                  </span>
                </p>
                <p>
                  التحمل الهوائي (70–80%):{' '}
                  <span className="font-mono font-bold text-orange-400">
                    {zones.zone3Low}–{zones.zone3High}
                  </span>
                </p>
              </div>
            </div>

            {/* 3) Injury Risk Card */}
            <div className="rounded-3xl border border-slate-800 bg-slate-950/70 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                {risk.isElevated ? (
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-green-400" />
                )}
                <span>تصنيف مخاطر الإصابة</span>
              </div>
              <p
                className={`mt-3 font-display text-2xl font-black ${
                  risk.isElevated ? 'text-amber-400' : 'text-green-400'
                }`}
              >
                {risk.level}
              </p>
              <p className="mt-3 border-t border-slate-800 pt-2.5 text-[11px] leading-5 text-slate-300">
                {risk.recommendation}
              </p>
            </div>
          </div>

          {/* Dynamic Goal Advice Panel */}
          <div className="rounded-3xl border border-slate-800 bg-slate-950/60 p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-green-400">
              <Activity className="h-4 w-4" />
              <span>{goalAdvice.title}</span>
            </div>
            <p className="mt-2 text-sm leading-7 text-slate-300">
              {goalAdvice.body}
            </p>
            <p className="mt-2 font-mono text-xs font-bold text-white tabular-nums">
              النطاق الموصى به حالياً: {goalAdvice.targetRange}
            </p>
          </div>

          {/* Mandatory Legal/Technical Acknowledgment (NO PAR-Q!) */}
          <div className="rounded-3xl border border-slate-700 bg-slate-950/90 p-5">
            <label className="flex cursor-pointer items-start gap-3 text-xs leading-6 text-slate-300">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-green-500"
              />
              <span>
                أقرّ بأنني اطّلعت على المؤشرات الفسيولوجية وتوصيات الوقاية أعلاه، وأتحمل مسؤوليتي القانونية والطبية الكاملة في استشارة طبيب مختص عند وجود أي عارض صحي قبل تطبيق التمارين، وألتزم بالتدرج العلمي الموصى به.
              </span>
            </label>

            <button
              type="button"
              disabled={!acknowledged}
              onClick={() => {
                onConfirmReady();
                onClose();
              }}
              className="mt-4 flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl bg-green-500 text-sm font-black text-black transition-all hover:bg-green-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
            >
              أؤكد جاهزيتي وبدء التطبيقات
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
