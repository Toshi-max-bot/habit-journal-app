-- HabitFlow (Concept A) initial schema with strict RLS
-- Applied to Supabase project: habit-journal (ap-northeast-1)

create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  reading_min integer not null default 0 check (reading_min >= 0 and reading_min <= 1440),
  exercise_min integer not null default 0 check (exercise_min >= 0 and exercise_min <= 1440),
  it_min integer not null default 0 check (it_min >= 0 and it_min <= 1440),
  lang_min integer not null default 0 check (lang_min >= 0 and lang_min <= 1440),
  cert_min integer not null default 0 check (cert_min >= 0 and cert_min <= 1440),
  sleep_hours numeric(3,1) not null default 7.0 check (sleep_hours >= 0 and sleep_hours <= 24),
  mental_score smallint not null default 7 check (mental_score >= 1 and mental_score <= 10),
  physical_score smallint not null default 7 check (physical_score >= 1 and physical_score <= 10),
  mood text not null default '🙂 順調',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_logs_user_date_unique unique (user_id, log_date)
);

create table if not exists public.user_goals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_target_min integer not null default 180 check (daily_target_min >= 15 and daily_target_min <= 1440),
  weekly_reading_min integer not null default 240 check (weekly_reading_min >= 0),
  weekly_exercise_min integer not null default 180 check (weekly_exercise_min >= 0),
  weekly_it_min integer not null default 420 check (weekly_it_min >= 0),
  weekly_lang_min integer not null default 180 check (weekly_lang_min >= 0),
  weekly_cert_min integer not null default 360 check (weekly_cert_min >= 0),
  target_sleep_hours numeric(3,1) not null default 7.5 check (target_sleep_hours >= 3 and target_sleep_hours <= 12),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_daily_logs_updated_at on public.daily_logs;
create trigger trg_daily_logs_updated_at
  before update on public.daily_logs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_user_goals_updated_at on public.user_goals;
create trigger trg_user_goals_updated_at
  before update on public.user_goals
  for each row execute function public.set_updated_at();

alter table public.daily_logs enable row level security;
alter table public.user_goals enable row level security;

revoke all on public.daily_logs from anon;
revoke all on public.user_goals from anon;
grant select, insert, update, delete on public.daily_logs to authenticated;
grant select, insert, update, delete on public.user_goals to authenticated;

create policy "Users can view own daily logs"
  on public.daily_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own daily logs"
  on public.daily_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own daily logs"
  on public.daily_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own daily logs"
  on public.daily_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can view own goals"
  on public.user_goals for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own goals"
  on public.user_goals for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own goals"
  on public.user_goals for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own goals"
  on public.user_goals for delete
  to authenticated
  using ((select auth.uid()) = user_id);
