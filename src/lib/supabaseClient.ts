import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  CoachingProgram,
  SavedProgramRow,
  SessionCompletionMap,
  UserProfileInput,
} from '../types/runz';

function normalizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
const supabaseUrl = normalizeSupabaseUrl(rawSupabaseUrl);
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export function isNetworkConnectionError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return (
    msg.includes('Failed to fetch') ||
    msg.includes('NetworkError') ||
    msg.includes('Load failed') ||
    msg.includes('fetch failed')
  );
}

function isMissingSchemaError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = error.message ?? '';
  return (
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    code === '42P01' ||
    msg.includes('schema cache') ||
    msg.includes('does not exist')
  );
}

export async function checkUsernameAvailable(username: string): Promise<{
  available: boolean;
  error?: string;
  networkError?: boolean;
}> {
  if (!supabase) {
    return {
      available: false,
      error: 'إعدادات قاعدة البيانات غير مكتملة حالياً. يمكنك استخدام دخول نسخة الأدمن التجريبية للمعاينة الفورية.',
      networkError: true,
    };
  }

  try {
    const { data, error } = await supabase.rpc('is_username_available', {
      candidate: username.trim(),
    });
    if (error) {
      if (isNetworkConnectionError(error)) {
        return { available: false, error: 'تعذّر الاتصال بقاعدة البيانات.', networkError: true };
      }
      // في حال عدم تثبيت RPC بعد، نحاول الفحص المباشر
      const { count, error: tableError } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .ilike('username', username.trim());

      if (isMissingSchemaError(tableError)) {
        return {
          available: false,
          error: 'جداول قاعدة البيانات غير مُنشأة بعد في Supabase. يرجى تنفيذ ملف supabase_setup.sql داخل SQL Editor في مشروعك أولاً.',
          networkError: true,
        };
      }
      return { available: (count ?? 0) === 0 };
    }
    return { available: Boolean(data) };
  } catch (err) {
    return {
      available: false,
      error: 'تعذّر الاتصال بالخادم للتحقق من اسم المستخدم.',
      networkError: isNetworkConnectionError(err),
    };
  }
}

export async function upsertAthleteProfile(
  userId: string,
  input: UserProfileInput
): Promise<void> {
  if (!supabase) return;
  await supabase.from('athlete_profiles').upsert(
    {
      user_id: userId,
      gender: input.gender,
      age: input.age,
      weight: input.weight,
      height: input.height,
      skill_level: input.skillLevel,
      goal: input.goal,
      program_type: input.programType,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
}

export async function fetchAthleteProfile(
  userId: string
): Promise<UserProfileInput | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('athlete_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return {
    gender: data.gender === 'female' ? 'female' : 'male',
    age: Number(data.age) || 28,
    weight: Number(data.weight) || 74,
    height: Number(data.height) || 174,
    skillLevel:
      data.skill_level === 'intermediate'
        ? 'intermediate'
        : data.skill_level === 'elite' || data.skill_level === 'advanced'
        ? 'elite'
        : 'beginner',
    goal: data.goal || 'fitness',
    programType: data.program_type || 'weekly_full',
  };
}

export async function fetchActiveProgram(
  userId: string
): Promise<SavedProgramRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('training_programs')
    .select('id, user_id, title, overview, program_json, created_at')
    .eq('user_id', userId)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return {
    id: data.id,
    userId: data.user_id,
    title: data.title,
    overview: data.overview,
    program: data.program_json as CoachingProgram,
    createdAt: data.created_at,
  };
}

export async function saveNewActiveProgram(
  userId: string,
  program: CoachingProgram
): Promise<string | null> {
  if (!supabase) return null;

  await supabase
    .from('training_programs')
    .update({ is_active: false })
    .eq('user_id', userId)
    .eq('is_active', true);

  const { data, error } = await supabase
    .from('training_programs')
    .insert({
      user_id: userId,
      title: program.title,
      overview: program.overview,
      program_json: program,
      is_active: true,
    })
    .select('id')
    .single();

  if (error || !data) return null;
  return data.id as string;
}

export async function updateActiveProgramJson(
  programId: string,
  userId: string,
  program: CoachingProgram
): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('training_programs')
    .update({
      title: program.title,
      overview: program.overview,
      program_json: program,
    })
    .eq('id', programId)
    .eq('user_id', userId);
}

export async function fetchSessionCompletions(
  userId: string,
  programId: string
): Promise<SessionCompletionMap> {
  if (!supabase) return {};
  const { data, error } = await supabase
    .from('session_completions')
    .select('month_number, week_number, day_name, completed')
    .eq('user_id', userId)
    .eq('program_id', programId);

  if (error || !data) return {};
  const map: SessionCompletionMap = {};
  for (const row of data) {
    const key = `m${row.month_number}-w${row.week_number}-${row.day_name}`;
    map[key] = Boolean(row.completed);
  }
  return map;
}

export async function upsertSessionCompletion(params: {
  userId: string;
  programId: string;
  monthNumber: number;
  weekNumber: number;
  dayName: string;
  completed: boolean;
}): Promise<void> {
  if (!supabase) return;
  await supabase.from('session_completions').upsert(
    {
      user_id: params.userId,
      program_id: params.programId,
      month_number: params.monthNumber,
      week_number: params.weekNumber,
      day_name: params.dayName,
      completed: params.completed,
      completed_at: new Date().toISOString(),
    },
    { onConflict: 'program_id,month_number,week_number,day_name' }
  );
}
