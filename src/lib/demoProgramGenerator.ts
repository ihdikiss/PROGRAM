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
  calculateRestMinutes,
  formatDurationArabic,
  getMonthBaseMinutes,
  getSundayLongRunSpec,
  getTuesdayGymSpec,
  getWeekWaveSchedule,
  LEVEL_DENSITY_RATIOS,
  sanitizeUserProfile,
} from './allawiEngine.ts';

function buildTuesdayGymSession(
  profile: UserProfileInput,
  weekNumber: number,
  isElevatedRisk: boolean,
  intensity: IntensityLevel
): TrainingSession {
  const spec = getTuesdayGymSpec(profile.skillLevel, weekNumber, isElevatedRisk);
  const safeIntensity: IntensityLevel = intensity === 'high' ? 'medium' : intensity === 'rest' ? 'low' : intensity;
  const recoveryTag = weekNumber === 4 ? ' (أسبوع استشفاء مخفّف)' : '';

  const speedDayName =
    profile.programType === 'three_day_condensed' ? 'الخميس' : 'الأربعاء';

  return {
    day: 'الثلاثاء',
    activity: `جيم تحمل عضلات الأرجل (دون فشل عضلي)${recoveryTag}`,
    type: 'تقوية تحمل عضلي للأرجل (تحويل عصبي عضلي)',
    sessionGoal: `تقوية أهم 3 عضلات لتحمل الجري دون الوصول للفشل العضلي لرفع الاقتصاد الحركي وتجهيز الأرجل لحصة الفارتلك/السرعة يوم ${speedDayName}.`,
    warmup:
      '8 دقائق إحماء عام: 4 دقائق مشي نشط أو دراجة ثابتة خفيفة + حركة مفصلية للحوض والركبتين والكاحلين + 1×10 سكوات بوزن الجسم دون وزن.',
    mainWorkout: `التمارين الثلاثة الأساسية (${spec.sets} مجموعات × ${spec.repsLabel} لكل عضلة، وراحة محددة بين كل مجموعة: ${spec.restBetweenSetsLabel}):\n1) ${spec.muscles[0]}.\n2) ${spec.muscles[1]}.\n3) ${spec.muscles[2]}.\nقاعدة الأداء: ${spec.loadGuidance} اختم بـ 5 دقائق إطالات خفيفة للأرجل.`,
    description: `جيم تحمل عضلي (3 عضلات أساسية × ${spec.sets} مجموعات × ${spec.repsLabel} مع راحة ${spec.restBetweenSetsLabel}) دون فشل عضلي تمهيداً ليوم ${speedDayName}.`,
    intensity: safeIntensity,
    duration: `${spec.durationMinutes} دقيقة`,
  };
}

function buildSundayLongRunSession(
  profile: UserProfileInput,
  monthNumber: number,
  weekNumber: number,
  zones: ReturnType<typeof calculateHrZones>,
  isElevatedRisk: boolean,
  intensity: IntensityLevel
): TrainingSession {
  const spec = getSundayLongRunSpec(
    profile.skillLevel,
    monthNumber,
    weekNumber,
    isElevatedRisk
  );
  const safeIntensity: IntensityLevel = intensity === 'rest' ? 'medium' : intensity;
  const isHighLong = safeIntensity === 'high';
  const hrRange = isHighLong
    ? `${zones.zone3Low}–${zones.zone4Low} نبضة/دقيقة (70%–81% MHR)`
    : `${zones.zone2Low}–${zones.zone3High} نبضة/دقيقة (60%–80% MHR)`;

  const levelDesc =
    profile.skillLevel === 'beginner'
      ? `مسافة تقديرية آمنة للمبتدئ (${spec.label})`
      : `مسافة تحمل طويلة فوق 15 كم (${spec.label})`;

  const warmupMinutes = isElevatedRisk ? 12 : 10;
  const recoveryNote =
    weekNumber === 4
      ? ' (أسبوع استشفاء: التزم بإيقاع مريح متحكَّم فيه دون إنهاك)'
      : '';

  return {
    day: 'الأحد',
    activity: `حصة التحمل الطويل القوية — ${spec.label}`,
    type: isHighLong
      ? 'تحمل طويل قوي (Zone 3–4)'
      : 'تحمل هوائي طويل (Zone 2–3)',
    sessionGoal: `قطع أطول مسافة أسبوعية ممكنة (${levelDesc}) لرفع التحمل القلبي والعضلي وبناء القدرة على الجري المتواصل.`,
    warmup: `${warmupMinutes} دقائق مشي سريع ثم هرولة لطيفة + تحريك مفصلي شامل للكاحل والركبتين والحوض وتمرين مرجحة الساقين.`,
    mainWorkout: `الجري المتواصل لمسافة ${spec.label} (حوالي ${spec.estimatedMinutes} دقيقة تقديرياً) ضمن نطاق نبض ${hrRange}${recoveryNote}. ${spec.paceGuidance}. اشرب رشفات ماء كل 20–25 دقيقة، واختم بـ 10 دقائق مشي تهدئة وإطالات ثابتة للساقين والحوض.`,
    description: `أطول حصة تحمل في الأسبوع: ${spec.label} (${spec.estimatedMinutes} دقيقة تقديرياً) بنطاق نبض ${hrRange}.`,
    intensity: safeIntensity,
    duration: `${spec.label} (~${spec.estimatedMinutes} د)`,
  };
}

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
  const shortRatio = ratio.split(' ')[0];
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
    const isThuRecovery = day === 'الخميس';
    const lowDuration = isThuRecovery
      ? Math.min(30, Math.max(20, Math.round((baseMinutes * 0.55) / 5) * 5))
      : safeDuration;
    const lowMode = isThuRecovery
      ? 'جري استشفائي خفيف جداً (Zone 2)'
      : isElevatedRisk && monthNumber === 1
      ? 'مشي سريع متدرج / هرولة خفيفة'
      : profile.goal === 'weight_loss'
      ? 'جري طويل المدى منخفض الشدة (حرق دهون)'
      : 'جري تأسيسي هوائي مريح';

    return {
      day,
      activity: lowMode,
      type: isThuRecovery ? 'استشفاء نشط خفيف (Zone 2)' : 'تحمل هوائي منخفض (Zone 2)',
      sessionGoal: isThuRecovery
        ? 'تنشيط الدورة الدموية وتسريع استشفاء الأرجل بعد فارتلك الأربعاء دون رفع الإجهاد.'
        : profile.goal === 'weight_loss'
        ? 'تحفيز أكسدة الدهون وتوسيع القاعدة الهوائية دون إجهاد المفاصل.'
        : 'تثبيت الإيقاع الهوائي وتنشيط الدورة الدموية بشدة مريحة.',
      warmup: `${warmUpMinutes} دقائق مشي متدرج السرعة + تحريك مفصلي للكاحل والركبة والحوض + تمرين مرجحة الساقين 2×10 لكل جهة.`,
      mainWorkout: `${lowDuration} دقيقة أداء مستمر مريح عند شدة 60%–70% من النبض الأقصى (${zones.zone2Low}–${zones.zone2High} نبضة/دقيقة). نسبة الكثافة: ${shortRatio}. اختم بـ 5 دقائق مشي تهدئة وإطالات خفيفة.`,
      description: `${lowMode} لمدة ${lowDuration} دقيقة ضمن نطاق النبض المريح (${zones.zone2Low}–${zones.zone2High} نبضة/دقيقة).`,
      intensity: 'low',
      duration: `${lowDuration} دقيقة`,
    };
  }

  const isFartlekDay =
    profile.programType === 'three_day_condensed'
      ? day === 'الخميس'
      : day === 'الأربعاء';

  if (intensity === 'medium') {
    const medMinutes = Math.max(20, Math.round((baseMinutes * 0.95) / 5) * 5);
    const workMinutes =
      profile.skillLevel === 'beginner'
        ? 1
        : profile.skillLevel === 'intermediate'
        ? 3
        : 6;
    const restMinutes = calculateRestMinutes(workMinutes, profile.skillLevel);
    const cycleMinutes = workMinutes + restMinutes;
    const cooldownMinutes = 5;
    const availableForReps = Math.max(cycleMinutes, medMinutes - cooldownMinutes);
    const reps = Math.max(2, Math.round((availableForReps + restMinutes) / cycleMinutes));
    const workLabel = formatDurationArabic(workMinutes);
    const restLabel = formatDurationArabic(restMinutes);
    const modeLabel =
      profile.skillLevel === 'beginner'
        ? 'هرولة متوسطة'
        : profile.skillLevel === 'intermediate'
        ? 'جري تحمل'
        : 'جري إيقاعي';
    const recoveryMode =
      profile.skillLevel === 'beginner' ? 'مشي نشط' : 'هرولة استشفائية خفيفة';

    return {
      day,
      activity: isFartlekDay
        ? 'فارتلك / سرعة مقسّمة محكومة'
        : profile.goal === 'race'
        ? 'جري تحمل متصاعد ومتزن'
        : 'تطوير التحمل الدوري التنفسي',
      type: isFartlekDay
        ? 'فارتلك وتحمل هوائي متوسط (Zone 3)'
        : 'تحمل هوائي متوسط (Zone 3)',
      sessionGoal: isFartlekDay
        ? 'تحويل قوة الجيم (الثلاثاء) إلى إيقاع جري سريع متزن ورفع كفاءة القلب والرئتين.'
        : 'رفع كفاءة القلب والرئتين وتحسين الاقتصاد في مجهود الجري.',
      warmup: `${warmUpMinutes} دقائق مشي سريع ثم هرولة لطيفة 5 دقائق + تفعيل عضلات الكاحل والركبتين وخطوات انسيابية قصيرة.`,
      mainWorkout: `${reps} تكرارات × ${workLabel} ${modeLabel} في شدة 70%–80% من النبض الأقصى (${zones.zone3Low}–${zones.zone3High} نبضة/دقيقة)، مع راحة محددة بين كل تكرار: ${restLabel} ${recoveryMode} (نسبة الكثافة ${shortRatio}). اختم بـ ${cooldownMinutes} دقائق تهدئة وتنفس عميق.`,
      description: `حصة ${isFartlekDay ? 'فارتلك/سرعة مقسّمة متوسطة' : 'تحمل هوائي متوسطة'} (${reps}×${workLabel} مع راحة ${restLabel} بين كل تكرار) لمدة إجمالية قرابة ${medMinutes} دقيقة بنبض ${zones.zone3Low}–${zones.zone3High} نبضة/دقيقة.`,
      intensity: 'medium',
      duration: `${medMinutes} دقيقة`,
    };
  }

  // high intensity
  const hiMinutes = Math.max(25, Math.round((baseMinutes * 0.85) / 5) * 5);
  const hiWorkMinutes =
    profile.skillLevel === 'beginner'
      ? 1
      : profile.skillLevel === 'intermediate'
      ? 2
      : 3;
  const hiRestMinutes = calculateRestMinutes(hiWorkMinutes, profile.skillLevel);
  const hiCooldownMinutes = profile.skillLevel === 'elite' ? 10 : 8;
  const hiCycleMinutes = hiWorkMinutes + hiRestMinutes;
  const hiAvailable = Math.max(hiCycleMinutes, hiMinutes - hiCooldownMinutes);
  const hiReps = Math.max(3, Math.round((hiAvailable + hiRestMinutes) / hiCycleMinutes));
  const hiWorkLabel = formatDurationArabic(hiWorkMinutes);
  const hiRestLabel = formatDurationArabic(hiRestMinutes);
  const recoveryHrGuide = Math.round(zones.zone2High);

  return {
    day,
    activity: isFartlekDay
      ? 'فارتلك / سرعة مقسّمة (بعد جيم الثلاثاء)'
      : profile.goal === 'race'
      ? 'تطوير العتبة والفارتلك الإيقاعي'
      : 'حصة إيقاع سريع متدرجة (قمة الأسبوع)',
    type: 'عتبة وسرعة محكومة (Zone 4)',
    sessionGoal: isFartlekDay
      ? 'تحويل قوة التحمل العضلي من جيم الثلاثاء إلى سرعة جري واقتصاد حركي أعلى في Zone 4.'
      : 'رفع القدرة الهوائية القصوى وتطوير العتبة اللاهوائية بأمان.',
    warmup:
      '12 دقيقة إحماء شامل: 6 دقائق مشي سريع ثم هرولة خفيفة + تمارين إطالة ديناميكية (رفع الركبتين، لمس الكعبين، فتح الحوض) + 2 تسارع تدريجي غير أقصى.',
    mainWorkout: `${hiReps} تكرارات × ${hiWorkLabel} عمل في شدة 81%–90% من النبض الأقصى (${zones.zone4Low}–${zones.zone4High} نبضة/دقيقة)، مع راحة واستشفاء نشط محدد بين كل تكرار لمدة ${hiRestLabel} مشي أو هرولة خفيفة وفق نسبة الكثافة ${shortRatio} (وهبوط النبض نحو ~${recoveryHrGuide} نبضة/دقيقة كمؤشر استرشادي ثانوي). اختم بـ ${hiCooldownMinutes} دقائق تهدئة وإطالات.`,
    description: `حصة ذروة عالية الشدة: ${hiReps} تكرارات × ${hiWorkLabel} مع راحة ${hiRestLabel} بين كل تكرار بنبض ${zones.zone4Low}–${zones.zone4High} نبضة/دقيقة.`,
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

  // Tuesday (index 1) = Leg Endurance Gym (NO failure)
  // Wednesday (index 2) = Fartlek / Speed intervals
  // Thursday (index 3) = Rest, Friday (index 4) = Low, Saturday (index 5) = Rest
  // Sunday (index 6) = Strong endurance long run (>15km for intermediate+)
  const sundayIntensity: IntensityLevel = allowHigh ? 'high' : 'medium';
  const wedIntensity: IntensityLevel = allowHigh ? 'high' : 'medium';

  if (profile.programType === 'three_day_condensed') {
    // 3-day condensed: Tuesday (index 1), Thursday (index 3), Sunday (index 6)
    if (weekNumber === 4) {
      return ['rest', 'low', 'rest', 'medium', 'rest', 'rest', 'medium'];
    }
    return [
      'rest',
      profile.skillLevel === 'beginner' || isElevatedRisk ? 'low' : 'medium',
      'rest',
      wedIntensity,
      'rest',
      'rest',
      sundayIntensity,
    ];
  }

  // weekly_full (Allawi load undulation: NEVER two consecutive 'high' days)
  // Week 4 = mandatory supercompensation recovery week (Thu & Sat rest, lower load)
  if (weekNumber === 4) {
    return ['low', 'low', 'medium', 'rest', 'low', 'rest', 'medium'];
  }

  // Beginners & elevated risk: 5 training days + 2 rest days (Thu & Sat) for joint safety
  if (profile.skillLevel === 'beginner' || isElevatedRisk) {
    return ['low', 'low', wedIntensity, 'rest', 'low', 'rest', 'medium'];
  }

  // Intermediate / Advanced / Elite (Weeks 1–3, safe risk):
  // 6 training days + Saturday rest (Thu = easy Zone 2 recovery run to protect progression)
  if (profile.skillLevel === 'elite' && allowHigh) {
    return ['medium', 'medium', wedIntensity, 'low', 'low', 'rest', sundayIntensity];
  }

  return ['low', 'medium', wedIntensity, 'low', 'low', 'rest', sundayIntensity];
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
    const allSessions: TrainingSession[] = DAYS_OF_WEEK.map((day, idx) =>
      day === 'الأحد'
        ? buildSundayLongRunSession(
            profile,
            monthNumber,
            w.week,
            zones,
            risk.isElevated,
            pattern[idx]
          )
        : day === 'الثلاثاء'
        ? buildTuesdayGymSession(
            profile,
            w.week,
            risk.isElevated,
            pattern[idx]
          )
        : buildDayTemplate(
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

    const sessions =
      profile.programType === 'three_day_condensed'
        ? allSessions.filter((s) => s.intensity !== 'rest')
        : allSessions;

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
