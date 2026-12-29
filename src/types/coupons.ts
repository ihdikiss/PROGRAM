export type CouponTaskType =
  | 'reach_mad_10'
  | 'reach_mad_20'
  | 'complete_first_week'
  | 'complete_week'
  | 'complete_sessions'
  | 'reach_month_pct'
  | 'custom';

export interface RewardCoupon {
  id: string;
  code: string;
  discountLabel: string;
  taskType: CouponTaskType;
  taskValue: number | null;
  rewardTitle: string;
  rewardDescription: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponInput {
  code: string;
  discountLabel: string;
  taskType: CouponTaskType;
  taskValue: number | null;
  rewardTitle: string;
  rewardDescription: string;
  isActive: boolean;
}

export const COUPON_TASK_LABELS: Record<CouponTaskType, string> = {
  reach_mad_10: 'المحطة الأولى: بلوغ 10 دراهم (كوبون 10 د.م)',
  reach_mad_20: 'المحطة الأخيرة: بلوغ 20 درهماً (كوبون 10 د.م)',
  complete_first_week: 'إتمام الأسبوع الأول بالكامل',
  complete_week: 'إتمام أي أسبوع بالكامل',
  complete_sessions: 'إتمام عدد محدد من الحصص',
  reach_month_pct: 'بلوغ نسبة إنجاز في الشهر (%)',
  custom: 'مهمة مخصصة',
};

export function formatCouponTaskSummary(
  taskType: CouponTaskType,
  taskValue: number | null
): string {
  switch (taskType) {
    case 'reach_mad_10':
      return 'بلوغ 10 دراهم في رصيد الإكمال (المحطة الأولى)';
    case 'reach_mad_20':
      return 'بلوغ 20 درهماً في رصيد الإكمال (المحطة الأخيرة)';
    case 'complete_first_week':
      return 'إتمام جميع حصص الأسبوع الأول';
    case 'complete_week':
      return 'إتمام جميع حصص أسبوع كامل';
    case 'complete_sessions':
      return `إتمام ${taskValue ?? 1} ${
        (taskValue ?? 1) === 1 ? 'حصة تدريبية' : (taskValue ?? 1) === 2 ? 'حصتين' : (taskValue ?? 1) <= 10 ? 'حصص تدريبية' : 'حصة تدريبية'
      }`;
    case 'reach_month_pct':
      return `الوصول إلى ${taskValue ?? 75}% من إنجاز الشهر`;
    case 'custom':
    default:
      return 'مهمة مخصصة';
  }
}

export interface WalletRewardConfig {
  firstWeekMad: number;
  middleWeekMad: number;
  finalWeekMad: number;
  totalCapMad: number;
  pointsPerMad: number;
  minOrderMad: number;
  storeNote: string;
  updatedAt?: string;
}

export const DEFAULT_WALLET_CONFIG: WalletRewardConfig = {
  firstWeekMad: 2,
  middleWeekMad: 1.5,
  finalWeekMad: 3,
  totalCapMad: 20,
  pointsPerMad: 10,
  minOrderMad: 200,
  storeNote: 'رصيدك يُستخدم للطلبات فوق 200 درهم في متجر MOFIT.',
};

export function getWeekRewardMad(
  globalWeekNumber: number,
  config: WalletRewardConfig
): number {
  if (globalWeekNumber <= 1) return config.firstWeekMad;
  if (globalWeekNumber === 12) return config.finalWeekMad;
  if (globalWeekNumber > 1 && globalWeekNumber < 12) return config.middleWeekMad;
  return 0;
}

export function formatMad(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export interface WeekRewardStatus {
  globalWeek: number;
  monthNumber: number;
  weekNumber: number;
  valueMad: number;
  points: number;
  completedSessions: number;
  totalSessions: number;
  unlocked: boolean;
}

export interface RunnerWalletSummary {
  earnedMad: number;
  earnedPoints: number;
  totalCapMad: number;
  totalCapPoints: number;
  progressPct: number;
  completedWeeksCount: number;
  totalWeeksInJourney: number;
  currentWeek: WeekRewardStatus;
  weeks: WeekRewardStatus[];
}

export function calculateRunnerWallet(params: {
  months: Array<{
    month: number;
    weeks: Array<{
      week: number;
      sessions: Array<{ day: string; intensity: string }>;
    }>;
  }>;
  programType: string;
  completions: Record<string, boolean>;
  activeMonthNumber: number;
  activeWeekNumber: number;
  config: WalletRewardConfig;
}): RunnerWalletSummary {
  const {
    months,
    programType,
    completions,
    activeMonthNumber,
    activeWeekNumber,
    config,
  } = params;

  const weeks: WeekRewardStatus[] = [];
  let rawEarnedMad = 0;

  for (let globalWeek = 1; globalWeek <= 12; globalWeek += 1) {
    const monthNumber = Math.ceil(globalWeek / 4);
    const weekNumber = ((globalWeek - 1) % 4) + 1;
    const valueMad = getWeekRewardMad(globalWeek, config);
    const points = Math.round(valueMad * config.pointsPerMad);

    const monthObj = months.find((m) => m.month === monthNumber);
    const weekObj = monthObj?.weeks.find((w) => w.week === weekNumber);
    const visibleSessions = weekObj
      ? programType === 'three_day_condensed'
        ? weekObj.sessions.filter((s) => s.intensity !== 'rest')
        : weekObj.sessions
      : [];

    const totalSessions = visibleSessions.length;
    const completedSessions = visibleSessions.filter(
      (s) => Boolean(completions[`m${monthNumber}-w${weekNumber}-${s.day}`]) === true
    ).length;

    const unlocked = totalSessions > 0 && completedSessions >= totalSessions;
    if (unlocked) {
      rawEarnedMad += valueMad;
    }

    weeks.push({
      globalWeek,
      monthNumber,
      weekNumber,
      valueMad,
      points,
      completedSessions,
      totalSessions,
      unlocked,
    });
  }

  const totalCapMad = Math.max(
    config.totalCapMad,
    Math.round(
      (config.firstWeekMad + config.middleWeekMad * 10 + config.finalWeekMad) *
        100
    ) / 100
  );
  const earnedMad = Math.min(
    totalCapMad,
    Math.round(rawEarnedMad * 100) / 100
  );
  const earnedPoints = Math.round(earnedMad * config.pointsPerMad);
  const totalCapPoints = Math.round(totalCapMad * config.pointsPerMad);
  const progressPct =
    totalCapMad > 0 ? Math.min(100, Math.round((earnedMad / totalCapMad) * 100)) : 0;

  const activeGlobalWeek = Math.min(
    12,
    Math.max(1, (activeMonthNumber - 1) * 4 + activeWeekNumber)
  );
  const currentWeek =
    weeks.find((w) => w.globalWeek === activeGlobalWeek) ?? weeks[0];

  return {
    earnedMad,
    earnedPoints,
    totalCapMad,
    totalCapPoints,
    progressPct,
    completedWeeksCount: weeks.filter((w) => w.unlocked).length,
    totalWeeksInJourney: 12,
    currentWeek,
    weeks,
  };
}

