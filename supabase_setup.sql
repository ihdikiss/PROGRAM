-- ============================================================================
-- RUNZ - Supabase Database Schema & Row Level Security (RLS)
-- مبني على أسس "حمل التدريب" - د. محمد حسن علاوي (الفصل الرابع)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1) جدول الملفات الشخصية للمستخدمين
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) >= 3),
  phone text,
  plan_type text not null default 'free' check (plan_type in ('free', 'premium', 'admin_demo')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ملاحظة أمنية: إنشاء السجل يتم عبر Trigger تلقائي عند التسجيل.
-- للتحقق من توفر اسم المستخدم قبل التسجيل دون كشف البيانات الشخصية، نستخدم دالة RPC محدودة.
create or replace function public.is_username_available(candidate text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.profiles
    where lower(username) = lower(trim(candidate))
  );
$$;

grant execute on function public.is_username_available(text) to anon, authenticated;

-- دالة وTrigger لإنشاء سجل profiles تلقائياً عند تسجيل مستخدم جديد
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_username text;
  raw_phone text;
  raw_plan text;
begin
  raw_username := coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(new.email, '@', 1));
  if char_length(raw_username) < 3 then
    raw_username := raw_username || '_rz';
  end if;

  raw_phone := nullif(trim(new.raw_user_meta_data->>'phone'), '');
  raw_plan := coalesce(nullif(trim(new.raw_user_meta_data->>'registration_type'), ''), 'free');
  if raw_plan not in ('free', 'premium', 'admin_demo') then
    raw_plan := 'free';
  end if;

  insert into public.profiles (id, username, phone, plan_type)
  values (new.id, raw_username, raw_phone, raw_plan)
  on conflict (id) do update
  set username = excluded.username,
      phone = coalesce(excluded.phone, public.profiles.phone);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2) جدول بيانات العداء الفسيولوجية
create table if not exists public.athlete_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gender text not null check (gender in ('male', 'female')),
  age int not null check (age between 12 and 90),
  weight numeric(5,1) not null check (weight between 30 and 220),
  height numeric(5,1) not null check (height between 120 and 230),
  skill_level text not null check (skill_level in ('beginner', 'intermediate', 'advanced', 'elite')),
  goal text not null check (goal in ('fitness', 'weight_loss', 'race')),
  program_type text not null check (program_type in ('weekly_full', 'three_day_condensed')),
  updated_at timestamptz not null default now()
);

alter table public.athlete_profiles enable row level security;

drop policy if exists "Users manage own athlete profile" on public.athlete_profiles;
create policy "Users manage own athlete profile"
  on public.athlete_profiles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3) جدول حفظ البرامج التدريبية المولّدة
create table if not exists public.training_programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  overview text not null,
  program_json jsonb not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_training_programs_user_active
  on public.training_programs (user_id, is_active, created_at desc);

alter table public.training_programs enable row level security;

drop policy if exists "Users manage own training programs" on public.training_programs;
create policy "Users manage own training programs"
  on public.training_programs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4) جدول حفظ إنجاز الأيام التدريبية
create table if not exists public.session_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  program_id uuid not null references public.training_programs(id) on delete cascade,
  month_number int not null check (month_number >= 1),
  week_number int not null check (week_number between 1 and 4),
  day_name text not null,
  completed boolean not null default true,
  completed_at timestamptz not null default now(),
  constraint uq_program_month_week_day unique (program_id, month_number, week_number, day_name)
);

create index if not exists idx_session_completions_program
  on public.session_completions (user_id, program_id);

alter table public.session_completions enable row level security;

drop policy if exists "Users manage own session completions" on public.session_completions;
create policy "Users manage own session completions"
  on public.session_completions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5) جدول بيانات دخول الأدمن (يُدار من الخادم فقط عبر service_role ولا يُقرأ من المتصفح)
create table if not exists public.admin_credentials (
  id text primary key,
  username text unique not null check (char_length(username) >= 3),
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_credentials enable row level security;

-- لا نضيف أي سياسة anon/authenticated حتى يبقى الجدول مقفلاً تماماً أمام المتصفح

-- 6) جدول كوبونات المكافآت والمهام المرتبطة بها
create table if not exists public.reward_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null check (char_length(code) between 3 and 24),
  discount_label text not null default 'خصم 10%',
  task_type text not null check (
    task_type in (
      'reach_mad_10',
      'reach_mad_20',
      'complete_first_week',
      'complete_week',
      'complete_sessions',
      'reach_month_pct',
      'custom'
    )
  ),
  task_value int,
  reward_title text not null,
  reward_description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.reward_coupons enable row level security;

drop policy if exists "Public can view active reward coupons" on public.reward_coupons;
create policy "Public can view active reward coupons"
  on public.reward_coupons for select
  using (is_active = true);

-- كوبونات المحطتين الافتراضية (10 دراهم + 10 دراهم، يمكن تعديلهما من /admin)
insert into public.reward_coupons (
  code,
  discount_label,
  task_type,
  task_value,
  reward_title,
  reward_description,
  is_active
)
select
  'MOFIT10',
  '10 دراهم',
  'reach_mad_10',
  10,
  'كود الكوبون الأول (المحطة 1)',
  'وصلت إلى 10 دراهم في رصيدك! استخدم الكود للطلبات فوق 200 درهم في متجر MOFIT.',
  true
where not exists (
  select 1 from public.reward_coupons where task_type = 'reach_mad_10'
);

insert into public.reward_coupons (
  code,
  discount_label,
  task_type,
  task_value,
  reward_title,
  reward_description,
  is_active
)
select
  'MOFIT20',
  '10 دراهم',
  'reach_mad_20',
  20,
  'كود الكوبون الثاني (المحطة الأخيرة)',
  'أتممت الـ3 أشهر ووصلت إلى 20 درهماً! هذا كوبونك الثاني بقيمة 10 دراهم.',
  true
where not exists (
  select 1 from public.reward_coupons where task_type = 'reach_mad_20'
);

-- 7) جدول إعدادات رصيد النقاط والدرهم المغربي (خطة 12 أسبوعاً = 20 درهماً)
create table if not exists public.reward_wallet_settings (
  id text primary key,
  first_week_mad numeric(6,2) not null default 2 check (first_week_mad >= 0 and first_week_mad <= 500),
  middle_week_mad numeric(6,2) not null default 1.5 check (middle_week_mad >= 0 and middle_week_mad <= 500),
  final_week_mad numeric(6,2) not null default 3 check (final_week_mad >= 0 and final_week_mad <= 500),
  total_cap_mad numeric(6,2) not null default 20 check (total_cap_mad >= 0 and total_cap_mad <= 5000),
  points_per_mad int not null default 10 check (points_per_mad between 1 and 100),
  min_order_mad int not null default 200 check (min_order_mad >= 0 and min_order_mad <= 50000),
  store_note text not null default 'رصيدك يُستخدم للطلبات فوق 200 درهم في متجر MOFIT.',
  updated_at timestamptz not null default now()
);

alter table public.reward_wallet_settings enable row level security;

drop policy if exists "Public can view reward wallet settings" on public.reward_wallet_settings;
create policy "Public can view reward wallet settings"
  on public.reward_wallet_settings for select
  using (true);

insert into public.reward_wallet_settings (
  id,
  first_week_mad,
  middle_week_mad,
  final_week_mad,
  total_cap_mad,
  points_per_mad,
  min_order_mad,
  store_note
)
values (
  'default',
  2,
  1.5,
  3,
  20,
  10,
  200,
  'رصيدك يُستخدم للطلبات فوق 200 درهم في متجر MOFIT.'
)
on conflict (id) do nothing;
