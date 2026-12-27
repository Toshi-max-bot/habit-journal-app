'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Cloud,
  CloudOff,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  Sun,
  LayoutGrid,
  BarChart3,
  ClipboardList,
  Trophy,
  Database,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import {
  DEFAULT_GOALS,
  type DailyLog,
  type UserGoals,
  createEmptyLog,
  generateSampleLogs,
  getTodayISO,
} from '@/lib/types'
import { TodayPanel } from './TodayPanel'
import { TrendCharts } from './TrendCharts'
import { WeeklySummary } from './WeeklySummary'
import { AuthModal } from './AuthModal'

const LOCAL_LOGS_KEY = 'habitflow_demo_logs_v1'
const LOCAL_GOALS_KEY = 'habitflow_demo_goals_v1'

interface HabitDashboardProps {
  initialUser: { id: string; email: string | null } | null
  initialLogs: DailyLog[]
  initialGoals: UserGoals | null
}

function indexByDate(logs: DailyLog[]): Record<string, DailyLog> {
  const map: Record<string, DailyLog> = {}
  logs.forEach((l) => {
    map[l.log_date] = {
      ...l,
      sleep_hours: Number(l.sleep_hours),
    }
  })
  return map
}

export function HabitDashboard({
  initialUser,
  initialLogs,
  initialGoals,
}: HabitDashboardProps) {
  const [user, setUser] = useState(initialUser)
  const [activeDate, setActiveDate] = useState<string>(() => getTodayISO())
  const [logsByDate, setLogsByDate] = useState<Record<string, DailyLog>>(() => {
    if (initialUser) {
      return indexByDate(initialLogs)
    }
    return indexByDate(generateSampleLogs(getTodayISO()))
  })
  const [goals, setGoals] = useState<UserGoals>(initialGoals ?? DEFAULT_GOALS)
  const [syncState, setSyncState] = useState<'demo' | 'synced' | 'saving' | 'error'>(
    initialUser ? 'synced' : 'demo'
  )
  const [mobileTab, setMobileTab] = useState<'today' | 'charts' | 'summary'>('today')
  const [desktopAllView, setDesktopAllView] = useState(true)
  const [dark, setDark] = useState(true)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [seeding, setSeeding] = useState(false)

  const saveTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  // Hydrate localStorage for guest/demo users on mount
  useEffect(() => {
    if (user) return
    try {
      const savedLogs = window.localStorage.getItem(LOCAL_LOGS_KEY)
      if (savedLogs) {
        const parsed = JSON.parse(savedLogs) as Record<string, DailyLog>
        if (parsed && Object.keys(parsed).length > 0) {
          setLogsByDate(parsed)
        }
      }
      const savedGoals = window.localStorage.getItem(LOCAL_GOALS_KEY)
      if (savedGoals) {
        setGoals({ ...DEFAULT_GOALS, ...(JSON.parse(savedGoals) as Partial<UserGoals>) })
      }
    } catch {
      // ignore corrupted local storage
    }
  }, [user])

  // Persist theme class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  const loadCloudData = useCallback(async () => {
    try {
      const supabase = createClient()
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()

      if (!authUser) {
        setUser(null)
        setSyncState('demo')
        return
      }

      setUser({ id: authUser.id, email: authUser.email ?? null })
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

      setLogsByDate(indexByDate((logRows ?? []) as DailyLog[]))
      if (goalRow) {
        setGoals({
          ...DEFAULT_GOALS,
          ...(goalRow as Partial<UserGoals>),
          target_sleep_hours: Number(goalRow.target_sleep_hours),
        })
      }
      setSyncState('synced')
    } catch {
      setSyncState('error')
    }
  }, [])

  // Subscribe to auth state changes
  useEffect(() => {
    let unsubscribe: (() => void) | undefined
    try {
      const supabase = createClient()
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          void loadCloudData()
        } else {
          setUser(null)
          setSyncState('demo')
        }
      })
      unsubscribe = () => subscription.unsubscribe()
    } catch {
      // Missing env vars in preview without Supabase config
    }
    return () => unsubscribe?.()
  }, [loadCloudData])

  const persistLogToCloud = useCallback(
    (log: DailyLog, userId: string) => {
      const existingTimer = saveTimersRef.current[log.log_date]
      if (existingTimer) clearTimeout(existingTimer)
      setSyncState('saving')

      saveTimersRef.current[log.log_date] = setTimeout(async () => {
        try {
          const supabase = createClient()
          const { error } = await supabase.from('daily_logs').upsert(
            {
              user_id: userId,
              log_date: log.log_date,
              reading_min: log.reading_min,
              exercise_min: log.exercise_min,
              it_min: log.it_min,
              lang_min: log.lang_min,
              cert_min: log.cert_min,
              sleep_hours: log.sleep_hours,
              mental_score: log.mental_score,
              physical_score: log.physical_score,
              mood: log.mood,
              note: log.note,
              habit_details: log.habit_details ?? {},
              meals: log.meals ?? {},
            },
            { onConflict: 'user_id,log_date' }
          )
          setSyncState(error ? 'error' : 'synced')
        } catch {
          setSyncState('error')
        }
      }, 350)
    },
    []
  )

  const handleUpdateLog = useCallback(
    (patch: Partial<DailyLog>) => {
      setLogsByDate((prev) => {
        const current = prev[activeDate] ?? createEmptyLog(activeDate)
        const updated: DailyLog = {
          ...current,
          ...patch,
          log_date: activeDate,
          habit_details: patch.habit_details
            ? { ...(current.habit_details ?? {}), ...patch.habit_details }
            : current.habit_details,
          meals: patch.meals
            ? { ...(current.meals ?? {}), ...patch.meals }
            : current.meals,
        }
        const nextMap = { ...prev, [activeDate]: updated }

        if (user) {
          persistLogToCloud(updated, user.id)
        } else {
          try {
            window.localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(nextMap))
          } catch {
            // ignore storage quota errors
          }
        }
        return nextMap
      })
    },
    [activeDate, persistLogToCloud, user]
  )

  const handleUpdateGoals = useCallback(
    async (nextGoals: UserGoals) => {
      setGoals(nextGoals)
      if (!user) {
        try {
          window.localStorage.setItem(LOCAL_GOALS_KEY, JSON.stringify(nextGoals))
        } catch {
          // ignore
        }
        return
      }
      setSyncState('saving')
      try {
        const supabase = createClient()
        const { error } = await supabase.from('user_goals').upsert(
          {
            user_id: user.id,
            ...nextGoals,
          },
          { onConflict: 'user_id' }
        )
        setSyncState(error ? 'error' : 'synced')
      } catch {
        setSyncState('error')
      }
    },
    [user]
  )

  const handleSeedCloudSample = async () => {
    if (!user) return
    setSeeding(true)
    setSyncState('saving')
    try {
      const sample = generateSampleLogs(getTodayISO())
      const supabase = createClient()
      const { error } = await supabase.from('daily_logs').upsert(
        sample.map((s) => ({
          user_id: user.id,
          ...s,
          habit_details: s.habit_details ?? {},
          meals: s.meals ?? {},
        })),
        { onConflict: 'user_id,log_date' }
      )
      if (!error) {
        setLogsByDate(indexByDate(sample))
        setSyncState('synced')
      } else {
        setSyncState('error')
      }
    } finally {
      setSeeding(false)
    }
  }

  const handleSignOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    setUser(null)
    setLogsByDate(indexByDate(generateSampleLogs(getTodayISO())))
    setSyncState('demo')
  }

  const currentLog = useMemo(
    () => logsByDate[activeDate] ?? createEmptyLog(activeDate),
    [logsByDate, activeDate]
  )

  const hasZeroCloudLogs = Boolean(user) && Object.keys(logsByDate).length === 0

  return (
    <div className="min-h-screen pb-20 lg:pb-8">
      {/* Top Navigation Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 90%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="max-w-[1440px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center text-sm font-black shadow-sm"
              style={{
                backgroundColor: 'var(--primary)',
                color: 'var(--primary-fg)',
              }}
            >
              H
            </div>
            <div>
              <div className="text-sm font-bold leading-tight">
                HabitFlow <span className="text-xs font-normal" style={{ color: 'var(--fg-muted)' }}>案A 決定版</span>
              </div>
              <div className="text-xs hidden sm:block" style={{ color: 'var(--fg-muted)' }}>
                音声入力 × 棒グラフ＆折れ線グラフ × Supabase同期
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Desktop Layout Toggle */}
            <button
              type="button"
              onClick={() => setDesktopAllView((v) => !v)}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:opacity-85"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                borderColor: 'var(--border)',
              }}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              {desktopAllView ? '3画面同時表示' : 'タブ切替表示'}
            </button>

            {/* Sync Status Pill */}
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border"
              style={{
                backgroundColor:
                  syncState === 'synced'
                    ? 'var(--soft-success)'
                    : 'var(--surface-subtle)',
                borderColor:
                  syncState === 'synced' ? 'var(--success)' : 'var(--border)',
                color:
                  syncState === 'synced'
                    ? 'var(--success)'
                    : syncState === 'error'
                      ? 'var(--danger)'
                      : 'var(--fg-muted)',
              }}
            >
              {syncState === 'saving' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {syncState === 'synced' && <Cloud className="w-3.5 h-3.5" />}
              {(syncState === 'demo' || syncState === 'error') && (
                <CloudOff className="w-3.5 h-3.5" />
              )}
              <span>
                {syncState === 'saving'
                  ? '保存中...'
                  : syncState === 'synced'
                    ? 'Supabase同期済'
                    : syncState === 'error'
                      ? '同期エラー'
                      : 'ローカル体験中'}
              </span>
            </div>

            {/* Theme Switch */}
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="p-2 rounded-lg border hover:opacity-80"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                borderColor: 'var(--border)',
              }}
              aria-label="テーマ切り替え"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Auth Action */}
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
                  borderColor: 'var(--border-strong)',
                }}
                title={user.email ?? 'ログアウト'}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ログアウト</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                style={{
                  backgroundColor: 'var(--primary)',
                  color: 'var(--primary-fg)',
                }}
              >
                <LogIn className="w-3.5 h-3.5" /> クラウド同期
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1440px] mx-auto px-4 py-4 space-y-4">
        {/* Contextual Banner */}
        {!user && (
          <div
            className="rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{
              backgroundColor: 'var(--soft-primary)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <span>
              現在は <strong>ローカル体験モード</strong>（サンプル14日分＋ブラウザ自動保存）です。Supabase にログインするとスマホ・PC間でクラウド同期できます。
            </span>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-2.5 py-1 rounded-lg font-bold"
              style={{
                backgroundColor: 'var(--primary)',
                color: 'var(--primary-fg)',
              }}
            >
              無料で同期を始める
            </button>
          </div>
        )}

        {hasZeroCloudLogs && (
          <div
            className="rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{
              backgroundColor: 'var(--soft-success)',
              borderColor: 'var(--success)',
            }}
          >
            <span>
              🎉 Supabase へログインしました！まずは今日の記録を声で入力するか、グラフ体験用にサンプル14日分を投入できます。
            </span>
            <button
              type="button"
              onClick={handleSeedCloudSample}
              disabled={seeding}
              className="px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--success)',
                color: '#ffffff',
              }}
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? '投入中...' : 'サンプル14日分をクラウド投入'}
            </button>
          </div>
        )}

        {/* Desktop 3-Screen Unified View OR Tabbed View */}
        {desktopAllView ? (
          <>
            {/* Desktop (>= lg): 12-column grid showing all 3 screens live! */}
            <div className="hidden lg:grid lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-4">
                <TodayPanel
                  log={currentLog}
                  goals={goals}
                  onChangeDate={setActiveDate}
                  onUpdateLog={handleUpdateLog}
                />
              </div>
              <div className="lg:col-span-8 space-y-4">
                <TrendCharts
                  logsByDate={logsByDate}
                  goals={goals}
                  activeDateISO={activeDate}
                  onSelectEditDate={setActiveDate}
                />
                <WeeklySummary
                  logsByDate={logsByDate}
                  goals={goals}
                  onUpdateGoals={handleUpdateGoals}
                />
              </div>
            </div>

            {/* Mobile/Tablet (< lg): Clean tabbed view */}
            <div className="lg:hidden">
              {mobileTab === 'today' && (
                <TodayPanel
                  log={currentLog}
                  goals={goals}
                  onChangeDate={setActiveDate}
                  onUpdateLog={handleUpdateLog}
                />
              )}
              {mobileTab === 'charts' && (
                <TrendCharts
                  logsByDate={logsByDate}
                  goals={goals}
                  activeDateISO={activeDate}
                  onSelectEditDate={(iso) => {
                    setActiveDate(iso)
                    setMobileTab('today')
                  }}
                />
              )}
              {mobileTab === 'summary' && (
                <WeeklySummary
                  logsByDate={logsByDate}
                  goals={goals}
                  onUpdateGoals={handleUpdateGoals}
                />
              )}
            </div>
          </>
        ) : (
          <div className="max-w-4xl mx-auto space-y-4">
            <div
              className="inline-flex rounded-xl border p-1 gap-1 text-xs"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              {[
                { id: 'today' as const, label: '📋 今日の記録' },
                { id: 'charts' as const, label: '📊 棒＆折れ線グラフ' },
                { id: 'summary' as const, label: '🏆 週間目標＆相関' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMobileTab(t.id)}
                  className="px-3 py-1.5 rounded-lg font-semibold"
                  style={{
                    backgroundColor:
                      mobileTab === t.id ? 'var(--primary)' : 'transparent',
                    color:
                      mobileTab === t.id ? 'var(--primary-fg)' : 'var(--fg-muted)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {mobileTab === 'today' && (
              <TodayPanel
                log={currentLog}
                goals={goals}
                onChangeDate={setActiveDate}
                onUpdateLog={handleUpdateLog}
              />
            )}
            {mobileTab === 'charts' && (
              <TrendCharts
                logsByDate={logsByDate}
                goals={goals}
                activeDateISO={activeDate}
                onSelectEditDate={(iso) => {
                  setActiveDate(iso)
                  setMobileTab('today')
                }}
              />
            )}
            {mobileTab === 'summary' && (
              <WeeklySummary
                logsByDate={logsByDate}
                goals={goals}
                onUpdateGoals={handleUpdateGoals}
              />
            )}
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="メインナビゲーション"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t grid grid-cols-3 text-xs backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 94%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => setMobileTab('today')}
          className="py-2.5 flex flex-col items-center gap-1 font-semibold"
          style={{
            color: mobileTab === 'today' ? 'var(--primary)' : 'var(--fg-muted)',
          }}
        >
          <ClipboardList className="w-4 h-4" />
          <span>今日の記録</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('charts')}
          className="py-2.5 flex flex-col items-center gap-1 font-semibold"
          style={{
            color: mobileTab === 'charts' ? 'var(--primary)' : 'var(--fg-muted)',
          }}
        >
          <BarChart3 className="w-4 h-4" />
          <span>推移グラフ</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('summary')}
          className="py-2.5 flex flex-col items-center gap-1 font-semibold"
          style={{
            color: mobileTab === 'summary' ? 'var(--primary)' : 'var(--fg-muted)',
          }}
        >
          <Trophy className="w-4 h-4" />
          <span>週間目標</span>
        </button>
      </nav>

      {/* Auth Modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={() => {
          void loadCloudData()
        }}
      />
    </div>
  )
}
