import {
  AlertTriangle,
  ArrowRight,
  HeartPulse,
  Scale,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  calculateBmi,
  calculateHrZones,
  calculateMhr,
} from '../lib/allawiEngine';
import { MOFIT_STORE_URL } from '../lib/storeConfig';
import type { UserProfileInput } from '../types/runz';

interface HealthReportModalProps {
  isOpen: boolean;
  profile: UserProfileInput;
  onClose: () => void;
  mode?: 'modal' | 'page';
  primaryButtonLabel?: string;
  onPrimaryAction?: () => void;
  onBack?: () => void;
}

interface JointRiskResult {
  level: 'safe' | 'warning' | 'danger';
  label: string;
  summary: string;
  tips: string[];
}

function assessJointWeightRisk(
  bmi: number,
  weightKg: number,
  idealMaxKg: number
): JointRiskResult {
  const extraKg = Math.max(0, Math.round((weightKg - idealMaxKg) * 10) / 10);

  if (bmi >= 30) {
    return {
      level: 'danger',
      label: 'خطر مرتفع على المفاصل',
      summary: `وزنك الحالي أعلى من النطاق الصحي${
        extraKg > 0 ? ` بحوالي ${extraKg} كجم` : ''
      }، مما يضاعف الضغط على الركبتين والكاحلين أثناء الجري.`,
      tips: [
        'ابدأ بالمشي السريع وتقليل الوزن قبل الجري لمسافات طويلة.',
        'اختر حذاءً بامتصاص صدمات جيد وتجنب الجري على الأرض الصلبة.',
        'توقف فوراً عند أي ألم في الركبة أو الكاحل.',
      ],
    };
  }

  if (bmi >= 25) {
    return {
      level: 'warning',
      label: 'خطر: ضغط زائد على المفاصل',
      summary: `مؤشر كتلة الجسم (${bmi}) مرتفع${
        extraKg > 0 ? ` (+${extraKg} كجم تقريباً فوق المثالي)` : ''
      }، ويزيد حمل الصدمات على المفاصل مع كل خطوة.`,
      tips: [
        'تدرج في مدة الجري ولا ترفع السرعة فجأة.',
        'ركّز على تقوية الفخذين والورك لتخفيف الضغط عن الركبة.',
        'حافظ على الإحماء الجيد قبل كل حصة.',
      ],
    };
  }

  return {
    level: 'safe',
    label: 'آمن على المفاصل',
    summary:
      bmi < 18.5
        ? `مؤشر كتلة الجسم (${bmi}) منخفض، لذلك الضغط على المفاصل محدود حالياً.`
        : `وزنك متناسب مع طولك (مؤشر الكتلة ${bmi}) ولا يفرض ضغطاً زائداً على الركبتين والكاحلين.`,
    tips:
      bmi < 18.5
        ? [
            'احرص على تغذية كافية تدعم طاقتك وعضلاتك.',
            'واظب على تمارين التقوية لحماية الأربطة والمفاصل.',
          ]
        : [
            'واصل الالتزام بالإحماء قبل الجري.',
            'حافظ على تمارين تقوية الأرجل أسبوعياً.',
          ],
  };
}

export default function HealthReportModal({
  isOpen,
  profile,
  onClose,
  mode = 'modal',
  primaryButtonLabel,
  onPrimaryAction,
  onBack,
}: HealthReportModalProps) {
  if (!isOpen) return null;

  const isPage = mode === 'page';
  const bmiData = calculateBmi(profile.weight, profile.height);
  const mhr = calculateMhr(profile.age);
  const zones = calculateHrZones(mhr);
  const jointRisk = assessJointWeightRisk(
    bmiData.bmi,
    profile.weight,
    bmiData.idealWeightMax
  );

  const riskCardStyles =
    jointRisk.level === 'danger'
      ? {
          card: 'border-red-500/70 bg-red-950/35',
          title: 'text-red-400',
          icon: <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />,
          badge: 'bg-red-500/20 text-red-300 border-red-500/40',
        }
      : jointRisk.level === 'warning'
      ? {
          card: 'border-amber-500/60 bg-amber-950/30',
          title: 'text-amber-400',
          icon: <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />,
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        }
      : {
          card: 'border-green-500/40 bg-green-950/25',
          title: 'text-green-400',
          icon: <ShieldCheck className="h-5 w-5 shrink-0 text-green-400" />,
          badge: 'bg-green-500/15 text-green-300 border-green-500/35',
        };

  const buttonText =
    primaryButtonLabel || (isPage ? 'مستعد الآن للبرنامج' : 'فهمت، العودة للبرنامج');

  const cardBody = (
    <div
      className={
        isPage
          ? 'mx-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 text-white shadow-2xl sm:rounded-[2rem]'
          : 'max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-slate-800 bg-slate-900 text-white shadow-2xl sm:max-h-[92vh] sm:rounded-[2rem]'
      }
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between gap-4 bg-gradient-to-l from-amber-600 to-red-600 px-5 py-4 sm:px-7 sm:py-5 ${
          isPage ? '' : 'sticky top-0 z-10'
        }`}
      >
        <div>
          <h2
            id="health-modal-title"
            className="font-display text-xl font-black text-white sm:text-2xl"
          >
            ملفك الفسيولوجي
          </h2>
          <p className="mt-0.5 text-xs font-medium text-white/85">
            ملخص وزنك ونبضك وتأثير ذلك على مفاصلك
          </p>
        </div>

        {isPage && onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-black/25 px-3 text-xs font-bold text-white transition-all hover:bg-black/40 active:scale-[0.97]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>تعديل البيانات</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="inline-flex h-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-black/25 px-3 text-xs font-bold text-white transition-all hover:bg-black/40 active:scale-[0.97]"
          >
            <span className="hidden sm:inline">إغلاق</span>
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="space-y-4 p-4 pb-6 sm:space-y-5 sm:p-7">
        {/* Primary Focus: Weight & Joint Impact Card */}
        <div className={`rounded-3xl border p-5 ${riskCardStyles.card}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              {riskCardStyles.icon}
              <span>تأثير الوزن على المفاصل</span>
            </div>
            <span
              className={`rounded-lg border px-2.5 py-1 text-xs font-black ${riskCardStyles.badge}`}
            >
              {jointRisk.level === 'safe' ? 'آمن' : 'تحذير'}
            </span>
          </div>

          <p className={`mt-3 font-display text-2xl font-black ${riskCardStyles.title}`}>
            {jointRisk.label}
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-200">
            {jointRisk.summary}
          </p>

          <ul className="mt-4 space-y-2 border-t border-white/10 pt-3.5 text-xs leading-6 text-slate-200">
            {jointRisk.tips.map((tip) => (
              <li key={tip} className="flex items-start gap-2">
                <span
                  className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                    jointRisk.level === 'danger'
                      ? 'bg-red-400'
                      : jointRisk.level === 'warning'
                      ? 'bg-amber-400'
                      : 'bg-green-400'
                  }`}
                />
                <span>{tip}</span>
              </li>
            ))}
          </ul>

          {jointRisk.level !== 'safe' && (
            <div className="mt-3.5 border-t border-white/10 pt-3">
              <a
                href={MOFIT_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-green-300 transition-colors hover:bg-green-500 hover:text-slate-950"
              >
                <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                <span>حماية الركبة تبدأ بحذاء مناسب — تصفح الأحذية</span>
              </a>
            </div>
          )}
        </div>

        {/* 2 Compact Metric Cards: BMI + Target HR */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
              <Scale className="h-4 w-4 text-green-400" />
              <span>مؤشر كتلة الجسم (BMI)</span>
            </div>
            <p className="mt-2.5 font-mono text-3xl font-black text-white tabular-nums">
              {bmiData.bmi}
            </p>
            <p className="mt-1 text-xs font-bold text-green-400">
              التصنيف: {bmiData.category}
            </p>
            <p className="mt-2.5 border-t border-slate-800 pt-2 text-[11px] text-slate-400 tabular-nums">
              الوزن المثالي للعداء: {bmiData.idealWeightMin} – {bmiData.idealWeightMax} كجم
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
              <HeartPulse className="h-4 w-4 text-orange-400" />
              <span>النبض المستهدف</span>
            </div>
            <p className="mt-2.5 font-mono text-3xl font-black text-white tabular-nums">
              {mhr}{' '}
              <span className="text-xs font-medium text-slate-400">نبضة/د</span>
            </p>
            <div className="mt-2.5 space-y-1 border-t border-slate-800 pt-2 text-[11px] text-slate-300 tabular-nums">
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
        </div>

        <button
          type="button"
          onClick={onPrimaryAction ?? onClose}
          className="flex h-14 w-full cursor-pointer items-center justify-center rounded-2xl border-b-4 border-green-700 bg-green-500 text-base font-black text-slate-950 shadow-lg shadow-green-500/25 transition-all hover:bg-green-400 active:translate-y-[2px] active:border-b-2"
        >
          {buttonText}
        </button>
      </div>
    </div>
  );

  if (isPage) {
    return (
      <section aria-labelledby="health-modal-title" className="w-full py-2 sm:py-4">
        {cardBody}
      </section>
    );
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="health-modal-title"
    >
      {cardBody}
    </div>
  );
}
