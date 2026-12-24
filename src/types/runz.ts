export type Gender = 'male' | 'female';
export type SkillLevel = 'beginner' | 'intermediate' | 'elite';
export type TrainingGoal = 'fitness' | 'weight_loss' | 'race';
export type ProgramType = 'weekly_full' | 'three_day_condensed';
export type PlanType = 'free' | 'premium' | 'admin_demo';
export type IntensityLevel = 'low' | 'medium' | 'high' | 'rest';

export interface UserProfileInput {
  gender: Gender;
  age: number;
  weight: number;
  height: number;
  skillLevel: SkillLevel;
  goal: TrainingGoal;
  programType: ProgramType;
}

export type StrengthExerciseId =
  | 'bodyweight_squats'
  | 'lunges'
  | 'single_leg_bridge'
  | 'step_ups'
  | 'lateral_squat_walk';

export interface StrengthExercise {
  id: StrengthExerciseId;
  nameAr: string;
  nameEn: string;
  sets: number;
  reps: string;
  rest: string;
  cue: string;
}

export interface TrainingSession {
  day: string;
  activity: string;
  type: string;
  sessionGoal: string;
  warmup: string;
  mainWorkout: string;
  description: string;
  intensity: IntensityLevel;
  duration: string;
  exercises?: StrengthExercise[];
}

export interface WeeklyPlan {
  week: number;
  focus: string;
  sessions: TrainingSession[];
}

export interface MonthlyPlan {
  month: number;
  title: string;
  weeks: WeeklyPlan[];
}

export interface CoachingProgram {
  title: string;
  overview: string;
  months: MonthlyPlan[];
  safetyWarnings: string[];
}

export type SessionCompletionMap = Record<string, boolean>;

export interface AuthSession {
  userId: string;
  username: string;
  email: string;
  phone?: string;
  planType: PlanType;
  isDemo: boolean;
}

export interface SavedProgramRow {
  id: string;
  userId: string;
  title: string;
  overview: string;
  program: CoachingProgram;
  createdAt: string;
}

export interface GroundedTip {
  summary: string;
  sources: Array<{ title?: string; url: string }>;
}

export const DAYS_OF_WEEK = [
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
  'الأحد',
] as const;

export const GOAL_LABELS: Record<TrainingGoal, string> = {
  fitness: 'تحسين اللياقة البدنية',
  weight_loss: 'تخسيس الوزن',
  race: 'الجري لسباق',
};

export const LEVEL_LABELS: Record<SkillLevel, string> = {
  beginner: 'مبتدئ (Progression 2:1)',
  intermediate: 'متوسط (Progression 1:1)',
  elite: 'محترف (Elite 1:0.5)',
};

export const PROGRAM_TYPE_LABELS: Record<ProgramType, string> = {
  weekly_full: 'برنامج أسبوعي كامل (5–6 أيام تدريب)',
  three_day_condensed: 'برنامج مكثف ثلاث أيام فقط (3 أيام تدريب)',
};

export function makeCompletionKey(month: number, week: number, day: string): string {
  return `m${month}-w${week}-${day}`;
}
