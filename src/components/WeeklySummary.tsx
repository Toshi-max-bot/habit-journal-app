'use client'

import { useMemo, useState } from 'react'
import { Settings2, Check, Sparkles } from 'lucide-react'
import {
  HABIT_META,
  type DailyLog,
  type UserGoals,
  createEmptyLog,
  formatDateShort,
  formatHoursMins,
  getTodayISO,
  getTotalActivityMin,
  shiftDateISO,
} from '@/lib/types'

interface WeeklySummaryProps {
  logsByDate: Record<string, DailyLog>
  goals: UserGoals
  onUpdateGoals: (next: UserGoals) => void
}

export function WeeklySummary({
  logsByDate,
  goals,
  onUpdateGoals,
}: WeeklySummaryProps) {
  const [editingGoals, setEditingGoals] = useState(false)
  const [draftGoals, setDraftGoals] = useState<UserGoals>(goals)

  const todayISO = getTodayISO()

  const { last7, prev7 } = useMemo(() => {
    const l7: DailyLog[] = []
    const p7: DailyLog[] = []
    for (let i = 6; i >= 0; i--) {
      const iso = shiftDateISO(todayISO, -i)
      l7.push(logsByDate[iso] ?? createEmptyLog(iso))
    }
    for (let i = 13; i >= 7; i--) {
      const iso = shiftDateISO(todayISO, -i)
      p7.push(logsByDate[iso] ?? createEmptyLog(iso))
    }
    return { last7: l7, prev7: p7 }
  }, [logsByDate, todayISO])

  const weekTotal = last7.reduce((sum, d) => sum + getTotalActivityMin(d), 0)
  const prevWeekTotal = prev7.reduce((sum, d) => sum + getTotalActivityMin(d), 0)
  const wowPct =
    prevWeekTotal > 0
      ? Math.round(((weekTotal - prevWeekTotal) / prevWeekTotal) * 100)
      : null

  // Dynamic correlation insight from last 14 days
  const insightText = useMemo(() => {
    const all14 = [...prev7, ...last7].filter((d) => getTotalActivityMin(d) > 0)
    if (all14.length < 4) {
      return '記録が4日以上たまると、睡眠時間や運動と学習時間の相関インサイトを自動分析して表示します。'
    }
    const wellSlept = all14.filter((d) => d.sleep_hours >= 7)
    const shortSlept = all14.filter((d) => d.sleep_hours < 7)
    if (wellSlept.length > 0 && shortSlept.length > 0) {
      const avgStudyGood = Math.round(
        wellSlept.reduce((a, d) => a + d.it_min + d.cert_min + d.reading_min + d.lang_min, 0) /
          wellSlept.length
      )
      const avgStudyLow = Math.round(
        shortSlept.reduce((a, d) => a + d.it_min + d.cert_min + d.reading_min + d.lang_min, 0) /
          shortSlept.length
      )
      const diff = avgStudyGood - avgStudyLow
      if (diff >= 10) {
        return `睡眠7時間以上の日は、学習合計が平均 +${diff}分 長い傾向があります。睡眠リズムを守ることが学習効率アップに直結しています。`
      }
    }
    const avgMental = (
      last7.reduce((a, d) => a + d.mental_score, 0) / last7.length
    ).toFixed(1)
    return `直近7日間の合計活動時間は ${formatHoursMins(weekTotal)}、平均メンタルは ${avgMental}点です。無理のないペースで継続できています！`
  }, [last7, prev7, weekTotal])

  const sparkDefs = [
    {
      key: 'sleep_hours' as const,
      title: '😴 睡眠(h)',
      color: 'var(--chart-sleep)',
      fmt: (v: number) => `${v.toFixed(1)}h`,
    },
    {
      key: 'mental_score' as const,
      title: '🧠 メンタル',
      color: 'var(--chart-mental)',
      fmt: (v: number) => `${v}点`,
    },
    {
      key: 'physical_score' as const,
      title: '💪 体調',
      color: 'var(--chart-physical)',
      fmt: (v: number) => `${v}点`,
    },
  ]

  return (
    <section
      className="rounded-2xl border p-4 sm:p-5 space-y-4 shadow-sm"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold">🏆 直近7日間の目標達成・横棒グラフ</h2>
          <div className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
            週計{' '}
            <span className="font-mono font-bold" style={{ color: 'var(--fg)' }}>
              {formatHoursMins(weekTotal)}
            </span>
            {wowPct !== null && (
              <span
                className="ml-2 font-mono font-semibold"
                style={{ color: wowPct >= 0 ? 'var(--success)' : 'var(--warning)' }}
              >
                先週比 {wowPct >= 0 ? `+${wowPct}%` : `${wowPct}%`}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setDraftGoals(goals)
            setEditingGoals((v) => !v)
          }}
          className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 hover:opacity-85"
          style={{
            backgroundColor: 'var(--surface-subtle)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <Settings2 className="w-3.5 h-3.5" /> 目標設定
        </button>
      </div>

      {/* Inline Goal Editor */}
      {editingGoals && (
        <div
          className="rounded-xl border p-3.5 space-y-3"
          style={{
            backgroundColor: 'var(--surface-subtle)',
            borderColor: 'var(--primary)',
          }}
        >
          <div className="text-xs font-bold">週間目標（分）＆1日目標を設定</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <label className="text-xs space-y-1">
              <span style={{ color: 'var(--fg-muted)' }}>1日合計目標(分)</span>
              <input
                type="number"
                value={draftGoals.daily_target_min}
                onChange={(e) =>
                  setDraftGoals((g) => ({
                    ...g,
                    daily_target_min: Math.max(15, parseInt(e.target.value || '0', 10)),
                  }))
                }
                className="w-full rounded-lg border px-2 py-1 font-mono"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border-strong)',
                }}
              />
            </label>
            {HABIT_META.map((h) => (
              <label key={h.key} className="text-xs space-y-1">
                <span style={{ color: 'var(--fg-muted)' }}>
                  {h.emoji} {h.shortLabel} 週目標(分)
                </span>
                <input
                  type="number"
                  value={draftGoals[h.goalField]}
                  onChange={(e) =>
                    setDraftGoals((g) => ({
                      ...g,
                      [h.goalField]: Math.max(0, parseInt(e.target.value || '0', 10)),
                    }))
                  }
                  className="w-full rounded-lg border px-2 py-1 font-mono"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border-strong)',
                  }}
                />
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingGoals(false)}
              className="px-3 py-1.5 rounded-lg text-xs border"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateGoals(draftGoals)
                setEditingGoals(false)
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1"
              style={{
                backgroundColor: 'var(--primary)',
                color: 'var(--primary-fg)',
              }}
            >
              <Check className="w-3.5 h-3.5" /> 保存
            </button>
          </div>
        </div>
      )}

      {/* Horizontal Progress Bars */}
      <div
        className="rounded-xl border p-3.5 space-y-3"
        style={{
          backgroundColor: 'var(--surface-subtle)',
          borderColor: 'var(--border)',
        }}
      >
        {HABIT_META.map((h) => {
          const sum = last7.reduce((acc, d) => acc + d[h.field], 0)
          const goal = Math.max(1, goals[h.goalField])
          const pct = Math.round((sum / goal) * 100)
          const barW = Math.min(100, pct)
          return (
            <div key={h.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-bold flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm"
                    style={{ backgroundColor: h.color }}
                  />
                  {h.emoji} {h.label}
                </span>
                <span className="font-mono tabular-nums">
                  <strong>{formatHoursMins(sum)}</strong>{' '}
                  <span style={{ color: 'var(--fg-muted)' }}>
                    / {formatHoursMins(goal)} ({pct}%)
                  </span>
                </span>
              </div>
              <div
                className="h-2.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--border)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${barW}%`, backgroundColor: h.color }}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* 7-Day Sleep / Mental / Physical Sparkbars */}
      <div className="grid grid-cols-3 gap-2.5">
        {sparkDefs.map((def) => {
          const avg = (
            last7.reduce((acc, d) => acc + Number(d[def.key]), 0) / last7.length
          ).toFixed(1)
          return (
            <div
              key={def.key}
              className="rounded-xl border p-2.5 space-y-2"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold truncate">{def.title}</span>
                <span className="font-mono font-bold">{avg}</span>
              </div>
              <div className="flex items-end gap-1 h-14 pt-1">
                {last7.map((d, idx) => {
                  const val = Number(d[def.key])
                  const pct = Math.max(12, Math.min(100, Math.round((val / 10) * 100)))
                  const isToday = idx === 6
                  return (
                    <div
                      key={d.log_date}
                      className="flex-1 h-full flex flex-col justify-end"
                      title={`${formatDateShort(d.log_date)}: ${def.fmt(val)}`}
                    >
                      <div
                        className="w-full rounded-t-sm transition-all duration-300"
                        style={{
                          height: `${pct}%`,
                          backgroundColor: def.color,
                          opacity: isToday ? 1 : 0.65,
                        }}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Auto Correlation Insight */}
      <div
        className="rounded-xl border p-3.5 space-y-1 text-xs leading-relaxed"
        style={{
          backgroundColor: 'var(--soft-success)',
          borderColor: 'var(--border)',
        }}
      >
        <div
          className="font-bold flex items-center gap-1.5"
          style={{ color: 'var(--success)' }}
        >
          <Sparkles className="w-3.5 h-3.5" /> 自動ふりかえりインサイト
        </div>
        <p>{insightText}</p>
      </div>
    </section>
  )
}
