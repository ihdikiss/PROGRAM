import {
  DAYS_OF_WEEK,
  GOAL_LABELS,
  LEVEL_LABELS,
} from '../types/runz.ts';
import type {
  CoachingProgram,
  IntensityLevel,
  MonthlyPlan,
  TrainingSession,
  UserProfileInput,
  WeeklyPlan,
} from '../types/runz.ts';
import {
  assessInjuryRisk,
  calculateBmi,
  calculateHrZones,
  calculateMhr,
  getMonthBaseMinutes,
  getWeekWaveSchedule,
  LEVEL_DENSITY_RATIOS,
  sanitizeUserProfile,
} from './allawiEngine.ts';

function buildDayTemplate(
  profile: UserProfileInput,
  monthNumber: number,
  weekNumber: number,
  day: string,
  intensity: IntensityLevel,
  baseMinutes: number,
  zones: ReturnType<typeof calculateHrZones>,
  isElevatedRisk: boolean
): TrainingSession {
  const ratio = LEVEL_DENSITY_RATIOS[profile.skillLevel];
  const isRecoveryWeek = weekNumber === 4;

  const restDay: TrainingSession = {
    day,
    activity: isRecoveryWeek ? 'استشفاء نشط وتنفس عميق' : 'يوم راحة واستشفاء عضلي',
    type: 'استشفاء / راحة',
    sessionGoal: 'تمكين العضلات والأربطة من البناء وتحقيق التكيف الفسيولوجي الزائد.',
    warmup: '10 دقائق مشي خفيف منزلي أو حركة مفصلية دائرية لطيفة دون أي مجهود.',
    mainWorkout:
      'راحة تامة من الجري مع إطالات ثابتة خفيفة (العضلة الخلفية، الرباعية، السمانة، الحوض) لمدة 15 دقيقة وشرب كمية كافية من الماء.',
    description: 'يوم راحة ضروري لمنع التدريب الزائد وتثبيت مكتسبات الجلسات السابقة.',
    intensity: 'rest',
    duration: 'يوم راحة',
  };

  if (intensity === 'rest') {
    return restDay;
  }

  const warmUpMinutes = isElevatedRisk ? 12 : 10;
  const safeDuration = Math.max(20, Math.round(baseMinutes / 5) * 5);

  if (intensity === 'low') {
    const lowMode =
      isElevatedRisk && monthNumber === 1
        ? 'مشي سريع متدرج / هرولة خفيفة'
        : profile.goal === 'weight_loss'
        ? 'جري طويل المدى منخفض الشدة (حرق دهون)'
        : 'جري تأسيسي هوائي مريح';

    return {
      day,
      activity: lowMode,
      type: 'تحمل هوائي منخفض (Zone 2)',
      sessionGoal:
        profile.goal === 'weight_loss'
          ? 'تحفيز أكسدة الدهون وتوسيع القاعدة الهوائية دون إجهاد المفاصل.'
          : 'تثبيت الإيقاع الهوائي وتنشيط الدورة الدموية بشدة مريحة.',
      warmup: `${warmUpMinutes} دقائق مشي متدرج السرعة + تحريك مفصلي للكاحل والركبة والحوض + تمرين مرجحة الساقين 2×10 لكل جهة.`,
      mainWorkout: `${safeDuration} دقيقة أداء مستمر عند شدة 60%–70% من النبض الأقصى (${zones.zone2Low}–${zones.zone2High} نبضة/دقيقة). نسبة الراحة/العمل: ${ratio}. اختم بـ 5 دقائق مشي تهدئة وإطالات خفيفة.`,
      description: `${lowMode} لمدة ${safeDuration} دقيقة ضمن نطاق حرق الدهون (${zones.zone2Low}–${zones.zone2High} نبضة/دقيقة).`,
      intensity: 'low',
      duration: `${safeDuration} دقيقة`,
    };
  }

  if (intensity === 'medium') {
    const medMinutes = Math.max(20, Math.round((baseMinutes * 0.95) / 5) * 5);
    const workRestHint =
      profile.skillLevel === 'beginner'
        ? 'كرر 1 دقيقة هرولة متوسطة متبوعة بـ 2 دقيقة مشي نشط'
        : profile.skillLevel === 'intermediate'
        ? 'كرر 3 دقائق جري تحمل متبوعة بـ 3 دقائق هرولة استشفائية'
        : 'مقاطع تحمل إيقاعية متواصلة أو 6 دقائق عمل مع 3 دقائق هرولة خفيفة';

    return {
      day,
      activity:
        profile.goal === 'race'
          ? 'جري تحمل متصاعد ومتزن'
          : 'تطوير التحمل الدوري التنفسي',
      type: 'تحمل هوائي متوسط (Zone 3)',
      sessionGoal: 'رفع كفاءة القلب والرئتين وتحسين الاقتصاد في مجهود الجري.',
      warmup: `${warmUpMinutes} دقائق مشي سريع ثم هرولة لطيفة 5 دقائق + تفعيل عضلات الكاحل والركبتين وخطوات انسيابية قصيرة.`,
      mainWorkout: `${medMinutes} دقيقة ضمن شدة 70%–80% من النبض الأقصى (${zones.zone3Low}–${zones.zone3High} نبضة/دقيقة). أسلوب التنفيذ: ${workRestHint}. اختم بـ 5 دقائق تهدئة وتنفس عميق.`,
      description: `حصة تحمل هوائي متوسطة لمدة ${medMinutes} دقيقة بنبض ${zones.zone3Low}–${zones.zone3High} نبضة/دقيقة.`,
      intensity: 'medium',
      duration: `${medMinutes} دقيقة`,
    };
  }

  // high intensity
  const hiMinutes = Math.max(25, Math.round((baseMinutes * 0.85) / 5) * 5);
  return {
    day,
    activity:
      profile.goal === 'race'
        ? 'تطوير العتبة والفارتلك الإيقاعي'
        : 'حصة إيقاع سريع متدرجة (قمة الأسبوع)',
    type: 'عتبة وسرعة محكومة (Zone 4)',
    sessionGoal: 'رفع القدرة الهوائية القصوى وتطوير العتبة اللاهوائية بأمان.',
    warmup:
      '12 دقيقة إحماء شامل: 6 دقائق مشي سريع ثم هرولة خفيفة + تمارين إطالة ديناميكية (رفع الركبتين، لمس الكعبين، فتح الحوض) + 2 تسارع تدريجي غير أقصى.',
    mainWorkout: `${hiMinutes} دقيقة تتضمن مقاطع عمل في شدة 81%–90% من النبض الأقصى (${zones.zone4Low}–${zones.zone4High} نبضة/دقيقة) وفق نسبة الكثافة ${ratio}، مفصولة دائماً باستشفاء نشط. اختم بـ 8 دقائق تهدئة وإطالات.`,
    description: `حصة ذروة عالية الشدة لمدة ${hiMinutes} دقيقة بنبض ${zones.zone4Low}–${zones.zone4High} نبضة/دقيقة.`,
    intensity: 'high',
    duration: `${hiMinutes} دقيقة`,
  };
}

function getWeekPattern(
  profile: UserProfileInput,
  weekNumber: number,
  isElevatedRisk: boolean
): IntensityLevel[] {
  const allowHigh =
    !isElevatedRisk &&
    weekNumber !== 4 &&
    profile.skillLevel !== 'beginner' &&
    profile.goal !== 'weight_loss';

  if (profile.programType === 'three_day_condensed') {
    if (weekNumber === 4) {
      return ['low', 'rest', 'low', 'rest', 'low', 'rest', 'rest'];
    }
    return [
      'medium',
      'rest',
      'low',
      'rest',
      allowHigh ? 'high' : 'medium',
      'rest',
      'rest',
    ];
  }

  // weekly_full (5-6 training days, NEVER two consecutive 'high' days)
  if (weekNumber === 4) {
    return ['low', 'rest', 'low', 'low', 'rest', 'low', 'rest'];
  }

  if (profile.skillLevel === 'beginner') {
    return ['low', 'rest', 'medium', 'low', 'rest', 'low', 'rest'];
  }

  if (profile.skillLevel === 'elite' && allowHigh) {
    return ['medium', 'low', 'high', 'low', 'medium', 'rest', 'high'];
  }

  return ['medium', 'low', allowHigh ? 'high' : 'medium', 'rest', 'medium', 'low', 'rest'];
}

export function generateDemoMonth(
  rawProfile: UserProfileInput,
  monthNumber: number
): MonthlyPlan {
  const profile = sanitizeUserProfile(rawProfile);
  const mhr = calculateMhr(profile.age);
  const zones = calculateHrZones(mhr);
  const bmi = calculateBmi(profile.weight, profile.height);
  const risk = assessInjuryRisk(bmi.bmi, profile.age);
  const monthBase = getMonthBaseMinutes(profile.skillLevel, monthNumber);
  const schedule = getWeekWaveSchedule(profile.skillLevel);

  const monthTitles: Record<number, string> = {
    1: 'الإعداد العام وبناء القاعدة الهوائية',
    2: 'التدرج الفسيولوجي ورفع التحمل',
    3: 'تطوير الكفاءة وتثبيت الذروة',
  };

  const weeks: WeeklyPlan[] = schedule.map((w) => {
    const pattern = getWeekPattern(profile, w.week, risk.isElevated);
    const weekBaseMinutes = Math.round(monthBase * w.multiplier);
    const sessions: TrainingSession[] = DAYS_OF_WEEK.map((day, idx) =>
      buildDayTemplate(
        profile,
        monthNumber,
        w.week,
        day,
        pattern[idx],
        weekBaseMinutes,
        zones,
        risk.isElevated
      )
    );

    return {
      week: w.week,
      focus: `${w.phaseTitle} (× ${w.multiplier.toFixed(2)}) — ${w.focusLabel}`,
      sessions,
    };
  });

  return {
    month: monthNumber,
    title: monthTitles[monthNumber] ?? `الدورة الشهرية المتقدمة (${monthNumber})`,
    weeks,
  };
}

export function generateDemoInitialProgram(
  rawProfile: UserProfileInput
): CoachingProgram {
  const profile = sanitizeUserProfile(rawProfile);
  const mhr = calculateMhr(profile.age);
  const zones = calculateHrZones(mhr);
  const bmi = calculateBmi(profile.weight, profile.height);
  const risk = assessInjuryRisk(bmi.bmi, profile.age);
  const firstMonth = generateDemoMonth(profile, 1);

  const goalLabel = GOAL_LABELS[profile.goal];
  const levelLabel = LEVEL_LABELS[profile.skillLevel];

  return {
    title: `برنامج RUNZ العلمي — ${goalLabel}`,
    overview: `صُمّم هذا البرنامج محلياً وفق قواعد الفصل الرابع (حمل التدريب) للدكتور محمد حسن علاوي لمستوى ${levelLabel}. أقصى نبض نظري ${mhr} نبضة/دقيقة، نطاق الأساس الهوائي ${zones.zone2Low}–${zones.zone2High} نبضة/دقيقة، ونظام التموج الشهري يتبع الإيقاع المتدرج مع أسبوع استشفاء في الأسبوع الرابع لتثبيت التكيف الزائد.`,
    months: [firstMonth],
    safetyWarnings: [
      `تقييم الجاهزية: ${risk.level} (مؤشر الكتلة ${bmi.bmi} · العمر ${profile.age} سنة). ${risk.recommendation}`,
      'يُمنع جمع حصتين عاليتي الشدة في يومين متتاليين؛ احترم أيام الراحة والاستشفاء النشط لتفادي التدريب الزائد.',
      'أوقف التمرين فوراً عند الشعور بدوار أو ألم حاد في الصدر أو المفاصل، واحرص على شرب الماء قبل الحصة وبعدها.',
    ],
  };
}
