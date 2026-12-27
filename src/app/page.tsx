import { createClient } from '@/lib/supabase/server'
import { HabitDashboard } from '@/components/HabitDashboard'
import type { DailyLog, UserGoals } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  let initialUser: { id: string; email: string | null } | null = null
  let initialLogs: DailyLog[] = []
  let initialGoals: UserGoals | null = null

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      initialUser = { id: user.id, email: user.email ?? null }

      const [{ data: logRows }, { data: goalRow }] = await Promise.all([
        supabase
          .from('daily_logs')
          .select(
            'log_date, reading_min, exercise_min, it_min, lang_min, cert_min, sleep_hours, mental_score, physical_score, mood, note, habit_details, meals'
          )
          .order('log_date', { ascending: true })
          .limit(120),
        supabase
          .from('user_goals')
          .select(
            'daily_target_min, weekly_reading_min, weekly_exercise_min, weekly_it_min, weekly_lang_min, weekly_cert_min, target_sleep_hours'
          )
          .maybeSingle(),
      ])

      initialLogs = (logRows ?? []) as DailyLog[]
      if (goalRow) {
        initialGoals = {
          ...(goalRow as UserGoals),
          target_sleep_hours: Number(goalRow.target_sleep_hours),
        }
      }
    }
  } catch {
    // Fallback gracefully into local demo mode if env vars are not set yet
  }

  return (
    <HabitDashboard
      initialUser={initialUser}
      initialLogs={initialLogs}
      initialGoals={initialGoals}
    />
  )
}
