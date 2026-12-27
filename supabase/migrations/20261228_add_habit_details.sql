alter table public.daily_logs
  add column if not exists habit_details jsonb not null default '{}'::jsonb;
