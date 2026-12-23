import type {
  SkillLevel,
  TrainingGoal,
  UserProfileInput,
} from '../types/runz.ts';

export interface HrZones {
  mhr: number;
  zone2Low: number;
  zone2High: number;
  zone3Low: number;
  zone3High: number;
  zone4Low: number;
  zone4High: number;
}

export interface BmiAssessment {
  bmi: number;
  category: 'تحت الوزن' | 'مثالي' | 'وزن زائد' | 'سمنة';
  idealWeightMin: number;
  idealWeightMax: number;
}

export interface InjuryRiskAssessment {
  level: 'متوسط الحمل' | 'آمن ومتكامل';
  isElevated: boolean;
  reasons: string[];
  recommendation: string;
}

export interface WeekMultiplierInfo {
  week: number;
  multiplier: number;
  phaseTitle: string;
  focusLabel: string;
}

export const BASE_VOLUME_MINUTES: Record<SkillLevel, number> = {
  beginner: 25,
  intermediate: 35,
  advanced: 45,
  elite: 55,
};

export const LEVEL_DENSITY_RATIOS: Record<SkillLevel, string> = {
  beginner: '2:1 (راحة ضعف زمن العمل)',
  intermediate: '1:1 (العمل يساوي الراحة)',
  advanced: '1:0.5 (العمل ضعف زمن الراحة)',
  elite: 'نسبة نخبة ديناميكية (استشفاء نشط محكوم بالنبض)',
};

export const UNDULATION_3_1: WeekMultiplierInfo[] = [
  {
    week: 1,
    multiplier: 1.0,
    phaseTitle: 'أسبوع التأسيس',
    focusLabel: 'بناء الإيقاع الهوائي وتهيئة الأربطة والمفاصل',
  },
  {
    week: 2,
    multiplier: 1.15,
    phaseTitle: 'التصاعد التدريجي',
    focusLabel: 'زيادة محسوبة في الحجم الزمني مع ثبات الكثافة',
  },
  {
    week: 3,
    multiplier: 1.3,
    phaseTitle: 'ذروة الموجة التدريبية',
    focusLabel: 'أعلى حمل في الدورة الشهرية لتحفيز التكيف الفسيولوجي',
  },
  {
    week: 4,
    multiplier: 0.75,
    phaseTitle: 'خفض الحمل والاستشفاء',
    focusLabel: 'تطبيق مبدأ التكيف الزائد ومنع الإجهاد المفرط',
  },
];

export const UNDULATION_2_1_BEGINNER: WeekMultiplierInfo[] = [
  {
    week: 1,
    multiplier: 1.0,
    phaseTitle: 'أسبوع التأسيس الهوائي',
    focusLabel: 'تكيف لطيف مع المدة الزمنية وحماية الركبة والمفاصل',
  },
  {
    week: 2,
    multiplier: 1.15,
    phaseTitle: 'التصاعد الهوائي المتدرج',
    focusLabel: 'زيادة تدريجية طفيفة في الزمن دون رفع الشدة المفاجئة',
  },
  {
    week: 3,
    multiplier: 1.15,
    phaseTitle: 'تثبيت التكيف الفسيولوجي',
    focusLabel: 'تثبيت الحمل قبل مرحلة الاستشفاء لضمان أمان المفاصل',
  },
  {
    week: 4,
    multiplier: 0.75,
    phaseTitle: 'خفض الحمل والاستشفاء',
    focusLabel: 'استشفاء نشط وتجديد مخزون الطاقة لتحقيق التكيف الزائد',
  },
];

export function calculateMhr(age: number): number {
  const safeAge = Math.min(90, Math.max(12, Math.round(age || 28)));
  return 220 - safeAge;
}

export function calculateHrZones(mhr: number): HrZones {
  return {
    mhr,
    zone2Low: Math.round(mhr * 0.6),
    zone2High: Math.round(mhr * 0.7),
    zone3Low: Math.round(mhr * 0.7),
    zone3High: Math.round(mhr * 0.8),
    zone4Low: Math.round(mhr * 0.81),
    zone4High: Math.round(mhr * 0.9),
  };
}

export function calculateBmi(weightKg: number, heightCm: number): BmiAssessment {
  const safeHeightM = Math.max(1.2, (heightCm || 172) / 100);
  const safeWeight = Math.max(30, weightKg || 72);
  const bmi = Math.round((safeWeight / (safeHeightM * safeHeightM)) * 10) / 10;

  let category: BmiAssessment['category'] = 'مثالي';
  if (bmi < 18.5) category = 'تحت الوزن';
  else if (bmi < 25) category = 'مثالي';
  else if (bmi < 30) category = 'وزن زائد';
  else category = 'سمنة';

  const idealWeightMin = Math.round(19.5 * safeHeightM * safeHeightM * 10) / 10;
  const idealWeightMax = Math.round(22.5 * safeHeightM * safeHeightM * 10) / 10;

  return { bmi, category, idealWeightMin, idealWeightMax };
}

export function assessInjuryRisk(bmi: number, age: number): InjuryRiskAssessment {
  const reasons: string[] = [];
  if (bmi > 26.5) {
    reasons.push(`مؤشر كتلة الجسم (${bmi}) يتجاوز حد الأمان الميكانيكي (26.5)`);
  }
  if (age > 45) {
    reasons.push(`العمر (${age} سنة) يستوجب حذراً قلبياً ومفصلياً أعلى`);
  }

  const isElevated = reasons.length > 0;
  return {
    level: isElevated ? 'متوسط الحمل' : 'آمن ومتكامل',
    isElevated,
    reasons,
    recommendation: isElevated
      ? 'خفّض صدمات المفاصل بالجري على أسطح مرنة، أطِل الإحماء إلى 12–15 دقيقة، واستبدل القفز والسرعات القصوى بالمشي السريع أو الجري المتدرج في الأسابيع الأولى.'
      : 'المؤشرات ضمن نطاق التحمل الآمن؛ حافظ على تموج الأحمال (3:1) والإطالة بعد كل حصة لتعزيز الارتداد الفسيولوجي.',
  };
}

export function getMonthBaseMinutes(skillLevel: SkillLevel, monthNumber: number): number {
  const base = BASE_VOLUME_MINUTES[skillLevel] ?? 30;
  return base + Math.max(0, monthNumber - 1) * 5;
}

export function getWeekWaveSchedule(skillLevel: SkillLevel): WeekMultiplierInfo[] {
  return skillLevel === 'beginner' ? UNDULATION_2_1_BEGINNER : UNDULATION_3_1;
}

export function getGoalAdvice(goal: TrainingGoal, zones: HrZones): {
  title: string;
  body: string;
  targetRange: string;
} {
  if (goal === 'weight_loss') {
    return {
      title: 'توجيه فسيولوجي مخصص لهدف تخسيس الوزن',
      body: 'لتحقيق أعلى معدل أكسدة دهون مع حماية المفاصل، التزم بالجري منخفض الشدة طويل المدة داخل النطاق الهوائي الهادئ وتجنّب الانطلاقات العنيفة التي تستنزف الجليكوجين سريعاً.',
      targetRange: `${zones.zone2Low} – ${zones.zone2High} نبضة/دقيقة (60%–70% MHR)`,
    };
  }
  if (goal === 'race') {
    return {
      title: 'توجيه فسيولوجي مخصص لهدف الجري لسباق',
      body: 'ابْنِ قاعدة التحمل الهوائي أولاً في النطاق الثالث قبل إدخال مقاطع العتبة والسرعة في النطاق الرابع. لا تجمع بين حصتين عاليتي الشدة في يومين متتاليين منعاً للتدريب الزائد.',
      targetRange: `${zones.zone3Low} – ${zones.zone4High} نبضة/دقيقة (70%–90% MHR)`,
    };
  }
  return {
    title: 'توجيه فسيولوجي مخصص لهدف تحسين اللياقة البدنية',
    body: 'التوازن بين الحصص الهوائية الهادئة والمتوسطة يرفع كفاءة القلب والجهاز التنفسي بأمان دون إجهاد مفرط، مع الالتزام بأسبوع الاستشفاء الرابع لتثبيت التكيف الزائد.',
    targetRange: `${zones.zone2Low} – ${zones.zone3High} نبضة/دقيقة (60%–80% MHR)`,
  };
}

export function sanitizeUserProfile(raw: Partial<UserProfileInput>): UserProfileInput {
  const gender = raw.gender === 'female' ? 'female' : 'male';
  const age = Math.min(90, Math.max(12, Math.round(Number(raw.age) || 28)));
  const weight = Math.min(220, Math.max(30, Math.round((Number(raw.weight) || 74) * 10) / 10));
  const height = Math.min(230, Math.max(120, Math.round((Number(raw.height) || 174) * 10) / 10));
  const skillLevel: SkillLevel =
    raw.skillLevel === 'intermediate' ||
    raw.skillLevel === 'advanced' ||
    raw.skillLevel === 'elite'
      ? raw.skillLevel
      : 'beginner';
  const goal: TrainingGoal =
    raw.goal === 'weight_loss' || raw.goal === 'race' ? raw.goal : 'fitness';
  const programType =
    raw.programType === 'three_day_condensed' ? 'three_day_condensed' : 'weekly_full';

  return { gender, age, weight, height, skillLevel, goal, programType };
}

export function buildAllawiConstraintsText(
  input: UserProfileInput,
  monthNumber: number
): string {
  const profile = sanitizeUserProfile(input);
  const mhr = calculateMhr(profile.age);
  const zones = calculateHrZones(mhr);
  const bmi = calculateBmi(profile.weight, profile.height);
  const risk = assessInjuryRisk(bmi.bmi, profile.age);
  const baseMinutes = getMonthBaseMinutes(profile.skillLevel, monthNumber);
  const schedule = getWeekWaveSchedule(profile.skillLevel);
  const densityRatio = LEVEL_DENSITY_RATIOS[profile.skillLevel];

  const goalText =
    profile.goal === 'weight_loss'
      ? 'تخسيس الوزن'
      : profile.goal === 'race'
      ? 'الجري لسباق'
      : 'تحسين اللياقة البدنية';

  const freqText =
    profile.programType === 'three_day_condensed'
      ? 'برنامج مكثف ثلاث أيام تدريب فقط أسبوعياً (وباقي الأيام الأربعة تكون راحة أو استشفاء نشط خفيف جداً).'
      : 'برنامج أسبوعي كامل (5-6 أيام تدريب متباينة الشدة + 1-2 يوم راحة واستشفاء).';

  const waveLines = schedule
    .map(
      (w) =>
        `الأسبوع ${w.week} (${w.phaseTitle}): معامل الحجم × ${w.multiplier.toFixed(2)} = تقريباً ${Math.round(
          baseMinutes * w.multiplier
        )} دقيقة للجلسة الأساسية — ${w.focusLabel}.`
    )
    .join('\n');

  const highLoadGuard = risk.isElevated
    ? 'قيد سلامة إلزامي: نظراً لارتفاع مؤشر الكتلة (>26.5) أو العمر (>45)، امنع الجري السريع الانفجاري والقفز العنيف، واستبدلهما بالمشي السريع أو الجري المتدرج لحماية المفاصل والقلب، وخفّض أيام الشدة العالية.'
    : 'سلامة المفاصل: امنع التقاء حصتين عاليتي الشدة (high) في يومين متتاليين داخل أي أسبوع منعاً للتدريب الزائد.';

  return [
    'أنت خبير تدريب جري عربي تعمل حصرياً داخل إطار القوانين الفسيولوجية لكتاب «علم التدريب الرياضي» للدكتور محمد حسن علاوي (الفصل الرابع — حمل التدريب).',
    'القيود الحسابية والرياضية الملزمة (يُمنع مخالفتها):',
    `- الشهر المطلوب: الشهر ${monthNumber}`,
    `- الجنس: ${profile.gender === 'female' ? 'أنثى' : 'ذكر'} | العمر: ${profile.age} سنة | الوزن: ${profile.weight} كجم | الطول: ${profile.height} سم`,
    `- مؤشر كتلة الجسم (BMI): ${bmi.bmi} (${bmi.category}) | الوزن المثالي للعداء: ${bmi.idealWeightMin}–${bmi.idealWeightMax} كجم`,
    `- النبض الأقصى (MHR = 220 - age): ${mhr} نبضة/دقيقة`,
    `- Zone 2 (حرق دهون / منخفض 60–70%): ${zones.zone2Low}–${zones.zone2High} نبضة/دقيقة`,
    `- Zone 3 (تحمل هوائي / متوسط 70–80%): ${zones.zone3Low}–${zones.zone3High} نبضة/دقيقة`,
    `- Zone 4 (عتبة وسرعة / عالٍ 81–90%): ${zones.zone4Low}–${zones.zone4High} نبضة/دقيقة`,
    `- الهدف التدريبي الوحيد المسموح: ${goalText} (لا تضف أي مسافات سباق مثل 5K أو 10K أو ماراثون).`,
    `- نسبة العمل إلى الراحة (الكثافة): ${densityRatio}`,
    `- توزيع الأسبوع: ${freqText}`,
    `- خطة التموج الإلزامية للأربعة أسابيع (الأساس لهذا الشهر = ${baseMinutes} دقيقة):`,
    waveLines,
    `- تقييم المخاطر: ${risk.level}. ${highLoadGuard}`,
    '- كل أسبوع يجب أن يحتوي بالضبط على 7 أيام بالترتيب: الاثنين، الثلاثاء، الأربعاء، الخميس، الجمعة، السبت، الأحد.',
    '- كل يوم يجب أن يملأ جميع الحقول: day, activity, type, sessionGoal, warmup (خطوات عملية للتسخينات الأولية), mainWorkout (المدة + الشدة + نطاق النبض), description, intensity ("low" | "medium" | "high" | "rest"), duration.',
    '- أرجع النتيجة بصيغة JSON مطابقة للمخطط فقط دون أي نص خارجه.',
  ].join('\n');
}
