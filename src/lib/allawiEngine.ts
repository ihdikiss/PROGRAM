import type {
  SkillLevel,
  StrengthExercise,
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

export interface SundayLongRunSpec {
  distanceKm: number;
  estimatedMinutes: number;
  isAbove15Km: boolean;
  label: string;
  paceGuidance: string;
}

export interface TuesdayGymSpec {
  sets: number;
  repsLabel: string;
  restBetweenSetsLabel: string;
  durationMinutes: number;
  loadGuidance: string;
  muscles: string[];
  exercises: StrengthExercise[];
}

export const BASE_VOLUME_MINUTES: Record<SkillLevel, number> = {
  beginner: 25,
  intermediate: 35,
  elite: 55,
};

export const LEVEL_DENSITY_RATIOS: Record<SkillLevel, string> = {
  beginner: '2:1 (راحة ضعف زمن العمل — راحة محددة بالدقائق بين كل تكرار)',
  intermediate: '1:1 (العمل يساوي الراحة — راحة محددة بالدقائق بين كل تكرار)',
  elite: '1:0.5 (العمل ضعف زمن الراحة — راحة زمنية محددة بالدقائق/الثواني لكل تكرار + متابعة هبوط النبض استرشادياً فقط)',
};

export const WORK_REST_MULTIPLIERS: Record<SkillLevel, number> = {
  beginner: 2,
  intermediate: 1,
  elite: 0.5,
};

export function calculateRestMinutes(
  workMinutes: number,
  skillLevel: SkillLevel
): number {
  const safeWork = Math.max(0.5, workMinutes);
  const multiplier = WORK_REST_MULTIPLIERS[skillLevel] ?? 1;
  return Math.round(safeWork * multiplier * 2) / 2;
}

export function formatDurationArabic(minutes: number): string {
  const totalSeconds = Math.max(30, Math.round(minutes * 60));
  const wholeMinutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;

  if (wholeMinutes === 0) {
    return `${remainingSeconds} ثانية`;
  }
  if (remainingSeconds === 0) {
    if (wholeMinutes === 1) return 'دقيقة واحدة';
    if (wholeMinutes === 2) return 'دقيقتين';
    if (wholeMinutes >= 3 && wholeMinutes <= 10) return `${wholeMinutes} دقائق`;
    return `${wholeMinutes} دقيقة`;
  }
  const minLabel =
    wholeMinutes === 1
      ? 'دقيقة'
      : wholeMinutes === 2
      ? 'دقيقتين'
      : wholeMinutes <= 10
      ? `${wholeMinutes} دقائق`
      : `${wholeMinutes} دقيقة`;
  return `${minLabel} و${remainingSeconds} ثانية (${totalSeconds} ثانية)`;
}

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

export function getSundayLongRunSpec(
  skillLevel: SkillLevel,
  monthNumber: number,
  weekNumber: number,
  isElevatedRisk: boolean
): SundayLongRunSpec {
  const safeMonth = Math.max(1, Math.round(monthNumber || 1));
  const extraMonth = safeMonth - 1;

  let distanceKm: number;
  let paceMinPerKm: number;
  let paceGuidance: string;

  if (skillLevel === 'beginner') {
    const base = isElevatedRisk ? 4 : 5;
    const progressed = Math.min(8, base + extraMonth);
    if (weekNumber === 1) distanceKm = progressed;
    else if (weekNumber === 2) distanceKm = Math.min(9, progressed + 1);
    else if (weekNumber === 3) distanceKm = Math.min(10, progressed + 1); // 2:1 hold for joints
    else distanceKm = Math.max(3, progressed - 1);
    paceMinPerKm = isElevatedRisk ? 8.5 : 7.75;
    paceGuidance = 'إيقاع هوائي مريح مع إمكانية دمج مشي سريع 1 دقيقة عند الحاجة';
  } else if (skillLevel === 'intermediate') {
    const base = Math.min(20, 16 + extraMonth);
    if (weekNumber === 1) distanceKm = base;
    else if (weekNumber === 2) distanceKm = Math.min(21, base + 1);
    else if (weekNumber === 3) distanceKm = Math.min(22, base + 2);
    else distanceKm = 16; // controlled >15km recovery long run
    paceMinPerKm = isElevatedRisk ? 6.75 : 6.0;
    paceGuidance = isElevatedRisk
      ? 'إيقاع ثابت مريح داخل Zone 2–3 لحماية المفاصل مع شرب الماء بانتظام'
      : 'إيقاع تحمل قوي وثابت مع رفع خفيف في آخر 3 كم';
  } else {
    // elite
    const base = Math.min(28, 20 + extraMonth * 2);
    if (weekNumber === 1) distanceKm = base;
    else if (weekNumber === 2) distanceKm = Math.min(30, base + 2);
    else if (weekNumber === 3) distanceKm = Math.min(34, base + 5);
    else distanceKm = Math.max(18, base - 2); // always >15km
    paceMinPerKm = isElevatedRisk ? 5.5 : 4.75;
    paceGuidance = 'تحمل طويل قوي بنهاية تصاعدية (آخر 4 كم قرب العتبة الهوائية)';
  }

  const estimatedMinutes = Math.max(25, Math.round((distanceKm * paceMinPerKm) / 5) * 5);

  return {
    distanceKm,
    estimatedMinutes,
    isAbove15Km: distanceKm > 15,
    label: `${distanceKm} كم`,
    paceGuidance,
  };
}

export function getTuesdayGymSpec(
  skillLevel: SkillLevel,
  weekNumber: number,
  isElevatedRisk: boolean
): TuesdayGymSpec {
  const isRecoveryWeek = weekNumber === 4;
  const isGentle = isRecoveryWeek || skillLevel === 'beginner' || isElevatedRisk;
  const isElite = !isGentle && skillLevel === 'elite';

  const sets = isRecoveryWeek ? 2 : isElite ? 4 : 3;
  const restShort = isGentle ? '45 ثانية' : isElite ? '30 ثانية' : '45 ثانية';
  const restStd = isGentle ? '60 ثانية' : '45 ثانية';

  const exercises: StrengthExercise[] = [
    {
      id: 'bodyweight_squats',
      nameAr: 'تمرين القرفصاء',
      nameEn: 'Bodyweight Squats',
      sets,
      reps: isGentle ? '15 تكراراً' : isElite ? '25 تكراراً' : '20 تكراراً',
      rest: restStd,
      cue: 'القدم بعرض الكتفين، ادفع الورك للخلف والظهر مستقيم.',
    },
    {
      id: 'lunges',
      nameAr: 'تمرين الطعنات',
      nameEn: 'Lunges',
      sets,
      reps: isGentle
        ? '10 تكرارات لكل رجل'
        : isElite
        ? '16 تكراراً لكل رجل'
        : '14 تكراراً لكل رجل',
      rest: restStd,
      cue: 'الجذع منتصب، والركبة الأمامية بزاوية 90° فوق الكاحل.',
    },
    {
      id: 'single_leg_bridge',
      nameAr: 'جسر الورك برجل واحدة',
      nameEn: 'Single-Leg Glute Bridge',
      sets,
      reps: isGentle
        ? '12 تكراراً لكل رجل'
        : isElite
        ? '20 تكراراً لكل رجل'
        : '15 تكراراً لكل رجل',
      rest: restShort,
      cue: 'ارفع الورك بخط مستقيم مع الكتف وثبّت ثانية بالأعلى.',
    },
    {
      id: 'step_ups',
      nameAr: 'التسلق / صعود الدرج',
      nameEn: 'Step-Ups',
      sets,
      reps: isGentle
        ? '10 تكرارات لكل رجل'
        : isElite
        ? '18 تكراراً لكل رجل'
        : '14 تكراراً لكل رجل',
      rest: restStd,
      cue: 'ادفع بكعب القدم العلوية واصعد بثبات دون ميلان.',
    },
    {
      id: 'lateral_squat_walk',
      nameAr: 'مشية السلطعون / القرفصاء الجانبي الثابت',
      nameEn: 'Lateral Squat Walk',
      sets,
      reps: isGentle
        ? '12 خطوة لكل جهة'
        : isElite
        ? '20 خطوة لكل جهة'
        : '15 خطوة لكل جهة',
      rest: restShort,
      cue: 'حافظ على ثني خفيف بالركبتين وتحرّك جانبياً بثبات الحوض.',
    },
  ];

  const muscles = exercises.map((ex) => `${ex.nameAr} (${ex.nameEn})`);

  if (isGentle) {
    return {
      sets,
      repsLabel: '10–15 تكراراً',
      restBetweenSetsLabel: restStd,
      durationMinutes: isRecoveryWeek ? 25 : 30,
      loadGuidance: 'وزن الجسم فقط، دون فشل عضلي (احتياطي 3 تكرارات).',
      muscles,
      exercises,
    };
  }

  if (skillLevel === 'intermediate') {
    return {
      sets,
      repsLabel: '14–20 تكراراً',
      restBetweenSetsLabel: restStd,
      durationMinutes: 35,
      loadGuidance: 'وزن الجسم أو وزن خفيف، دون فشل عضلي (احتياطي 2–3 تكرارات).',
      muscles,
      exercises,
    };
  }

  return {
    sets,
    repsLabel: '16–25 تكراراً',
    restBetweenSetsLabel: restStd,
    durationMinutes: 40,
    loadGuidance: 'وزن الجسم أو وزن خفيف بتكرارات عالية، دون فشل عضلي (احتياطي 2–3 تكرارات).',
    muscles,
    exercises,
  };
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
  const rawLevel = String(raw.skillLevel ?? '');
  const skillLevel: SkillLevel =
    rawLevel === 'intermediate'
      ? 'intermediate'
      : rawLevel === 'elite' || rawLevel === 'advanced'
      ? 'elite'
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
      ? 'برنامج مكثف ثلاث أيام تدريب فقط أسبوعياً: أرجع فقط 3 جلسات (الثلاثاء، الخميس، الأحد) ولا تُضف أيام الراحة الأربعة في المخرجات أبداً.'
      : 'برنامج أسبوعي كامل (5-6 أيام تدريب متباينة الشدة + 1-2 يوم راحة واستشفاء).';

  const daysRuleText =
    profile.programType === 'three_day_condensed'
      ? '- كل أسبوع في البرنامج المكثف يجب أن يحتوي بالضبط على **3 أيام تدريب فقط** بالترتيب: الثلاثاء، الخميس، الأحد (يُمنع إظهار أو إضافة الاثنين أو الأربعاء أو الجمعة أو السبت أو أي يوم راحة).'
      : '- كل أسبوع يجب أن يحتوي بالضبط على 7 أيام بالترتيب: الاثنين، الثلاثاء، الأربعاء، الخميس، الجمعة، السبت، الأحد.';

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

  const exampleWorkMinutes = 3;
  const exampleRestMinutes = calculateRestMinutes(exampleWorkMinutes, profile.skillLevel);
  const exampleRestLabel = formatDurationArabic(exampleRestMinutes);

  const sundayLongRunLines = [1, 2, 3, 4]
    .map((wk) => {
      const spec = getSundayLongRunSpec(profile.skillLevel, monthNumber, wk, risk.isElevated);
      return `الأسبوع ${wk}: ${spec.label} (حوالي ${spec.estimatedMinutes} دقيقة)`;
    })
    .join(' | ');

  const sundayRuleText =
    profile.skillLevel === 'beginner'
      ? `حصة يوم الأحد الإلزامية (أطول جري أسبوعي للمبتدئ بمسافة تقديرية آمنة): ${sundayLongRunLines}.`
      : `حصة يوم الأحد الإلزامية (حصة تحمل قوية بأطول مسافة ممكنة — يجب أن تتجاوز 15 كم في كل أسبوع): ${sundayLongRunLines}.`;

  const tuesdayGym = getTuesdayGymSpec(profile.skillLevel, 1, risk.isElevated);
  const tuesdayExercisesSummary = tuesdayGym.exercises
    .map((e) => `${e.nameAr} (${e.nameEn}): ${e.sets}×${e.reps} راحة ${e.rest}`)
    .join(' | ');
  const tuesdayGymRule =
    profile.programType === 'three_day_condensed'
      ? `قاعدة إلزامية للبرنامج المكثف (3 أيام فقط): اجعل يوم **الثلاثاء** حصة تقوية تحمل عضلات الأرجل بوزن الجسم أو وزن خفيف وبتكرارات عالية دون فشل عضلي ودون حشو، بالتمارين الخمسة التالية فقط: ${tuesdayExercisesSummary}. واجعل يوم **الخميس** حصة **فارتلك أو سرعة مقسّمة** بزمن عمل وراحة محددة بالدقائق/الثواني، ويوم **الأحد** حصة التحمل الطويلة القوية، ولا تضف أي أيام أخرى في sessions.`
      : profile.skillLevel === 'beginner' || risk.isElevated
      ? `قاعدة إلزامية ليوم الثلاثاء يتبعه الأربعاء: اجعل يوم **الثلاثاء** حصة تقوية تحمل عضلات الأرجل بوزن الجسم فقط وبتكرارات عالية دون فشل عضلي ودون حشو، بالتمارين الخمسة التالية فقط: ${tuesdayExercisesSummary}. واجعل يوم **الأربعاء** مباشرة بعدها حصة **فارتلك أو سرعة مقسّمة** بزمن عمل وراحة محددة بالدقائق/الثواني، ثم الخميس راحة والجمعة جري خفيف والسبت راحة قبل أحد التحمل الطويل.`
      : `قاعدة إلزامية ليوم الثلاثاء يتبعه الأربعاء: اجعل يوم **الثلاثاء** حصة تقوية تحمل عضلات الأرجل بوزن الجسم أو وزن خفيف وبتكرارات عالية دون فشل عضلي ودون حشو، بالتمارين الخمسة التالية فقط: ${tuesdayExercisesSummary}. واجعل يوم **الأربعاء** مباشرة بعدها حصة **فارتلك أو سرعة مقسّمة** بزمن عمل وراحة محددة بالدقائق/الثواني، وفي الأسابيع 1–3 (البرنامج الكامل) اجعل الخميس جرياً استشفائياً خفيفاً جداً في Zone 2 (20–30 دقيقة لتنشيط الاستشفاء وإكمال 6 أيام تدريب) والجمعة خفيفاً والسبت راحة قبل أحد التحمل الطويل، وفي الأسبوع 4 حوّل الخميس إلى راحة كاملة.`;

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
    `- الهدف التدريبي الوحيد المسموح: ${goalText} (لا تضف مسميات سباق مثل 5K أو 10K أو ماراثون في الأهداف، مع الالتزام بمسافة حصة الأحد الطويلة أدناه).`,
    `- نسبة العمل إلى الراحة (الكثافة): ${densityRatio}`,
    `- قاعدة التدرج والتموج الأساسية (علاوي — الفصل الرابع): كل أسبوع له هدف واضح متدرج؛ لا ترفع الحمل في الأسبوع 4 أبداً بل اخفضه لتحقيق التكيف الزائد، ولا تجمع حصتين عاليتي الشدة متتاليتين، واجعل الحصة السادسة (الخميس) إن وُجدت استشفائية خفيفة جداً في Zone 2 فقط.`,
    `- قاعدة إلزامية لحصص الفارتلك والتكرارات (intervals): يجب دائماً كتابة ثلاثة عناصر صريحة داخل mainWorkout: (1) عدد التكرارات، (2) مدة كل تكرار عمل بالدقائق أو الثواني، (3) مدة الراحة/الاستشفاء النشط بين كل تكرار بالدقائق أو الثواني وفق نسبة الكثافة (مثال لهذا المستوى: عند عمل 3 دقائق يكون الاستشفاء بين كل تكرار ${exampleRestLabel} مشي أو هرولة خفيفة). يُمنع تماماً كتابة عبارة «حتى هبوط النبض إلى ...» دون تحديد مدة زمنية ثابتة بالدقائق أو الثواني؛ يمكن إضافة هبوط النبض فقط كمؤشر استرشادي ثانوي.`,
    `- ${tuesdayGymRule}`,
    `- قاعدة إلزامية ليوم الأحد (كل أسبوع دون استثناء): ${sundayRuleText} ${profile.programType === 'three_day_condensed' ? '' : 'اجعل يوم السبت راحة أو استشفاء خفيفاً ويوم الاثنين منخفض الشدة أو متوسطاً حتى لا تتجاور حصتان عاليتا الشدة. '}اذكر المسافة بالكيلومترات والزمن التقديري والترطيب المنتظم كل 20–25 دقيقة داخل mainWorkout ليوم الأحد.`,
    `- توزيع الأسبوع: ${freqText}`,
    `- خطة التموج الإلزامية للأربعة أسابيع (الأساس لهذا الشهر = ${baseMinutes} دقيقة):`,
    waveLines,
    `- تقييم المخاطر: ${risk.level}. ${highLoadGuard}`,
    daysRuleText,
    '- كل يوم يجب أن يملأ جميع الحقول: day, activity, type, sessionGoal, warmup (خطوات عملية للتسخينات الأولية), mainWorkout (المدة + المسافة ليوم الأحد + تفاصيل العضلات والمجموعات والراحة ليوم الثلاثاء + عدد التكرارات وزمن العمل وزمن الراحة الصريح بالدقائق/الثواني إن كانت الحصة متقطعة + الشدة + نطاق النبض), description, intensity ("low" | "medium" | "high" | "rest"), duration.',
    '- أرجع النتيجة بصيغة JSON مطابقة للمخطط فقط دون أي نص خارجه.',
  ].join('\n');
}
