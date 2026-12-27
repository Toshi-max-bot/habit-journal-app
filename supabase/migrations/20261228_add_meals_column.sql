-- Add per-day meals log (breakfast, lunch, dinner, snack) to daily_logs
alter table public.daily_logs
  add column if not exists meals jsonb not null default '{}'::jsonb;
