'use client'

import { useMemo, useState } from 'react'
import {
  CONDITION_META,
  HABIT_META,
  MEAL_META,
  type ChartMode,
  type DailyLog,
  type SeriesKey,
  type UserGoals,
  createEmptyLog,
  formatDateJa,
  formatDateShort,
  formatHoursMins,
  getTodayISO,
  getTotalActivityMin,
  shiftDateISO,
} from '@/lib/types'

interface TrendChartsProps {
  logsByDate: Record<string, DailyLog>
  goals: UserGoals
  activeDateISO: string
  onSelectEditDate: (iso: string) => void
}

const CHART_MODES: Array<{ id: ChartMode; label: string; hint: string }> = [
  {
    id: 'combo',
    label: '🔀 棒＋心身コンボ',
    hint: '棒＝5習慣の合計内訳(左軸) / 点線◆＝睡眠＆心身(右軸)',
  },
  {
    id: 'stacked',
    label: '📊 積み上げ棒',
    hint: '積み上げ棒グラフ＝1日の合計ボリュームと内訳（点線＝日次目標）',
  },
  {
    id: 'grouped',
    label: '📶 項目別棒',
    hint: '項目別棒グラフ＝各習慣の伸び方を日ごとに直接比較',
  },
  {
    id: 'line',
    label: '📈 折れ線',
    hint: '2軸折れ線グラフ＝活動時間(左軸) × 睡眠＆心身(右軸)',
  },
]

export function TrendCharts({
  logsByDate,
  goals,
  activeDateISO,
  onSelectEditDate,
}: TrendChartsProps) {
  const [mode, setMode] = useState<ChartMode>('combo')
  const [range, setRange] = useState<7 | 14 | 30>(14)
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({
    reading: true,
    exercise: true,
    it: true,
    lang: true,
    cert: true,
    sleep: true,
    mental: true,
    physical: true,
  })
  const [selectedDateISO, setSelectedDateISO] = useState<string>(activeDateISO)

  const anchorISO = useMemo(() => {
    const today = getTodayISO()
    return activeDateISO > today ? activeDateISO : today
  }, [activeDateISO])

  const seriesData = useMemo(() => {
    const items: DailyLog[] = []
    for (let i = range - 1; i >= 0; i--) {
      const iso = shiftDateISO(anchorISO, -i)
      items.push(logsByDate[iso] ?? createEmptyLog(iso))
    }
    return items
  }, [anchorISO, logsByDate, range])

  const effectiveSelectedIdx = useMemo(() => {
    const idx = seriesData.findIndex((d) => d.log_date === selectedDateISO)
    if (idx !== -1) return idx
    const activeIdx = seriesData.findIndex((d) => d.log_date === activeDateISO)
    return activeIdx !== -1 ? activeIdx : seriesData.length - 1
  }, [seriesData, selectedDateISO, activeDateISO])

  const selectedDay = seriesData[effectiveSelectedIdx] ?? createEmptyLog(anchorISO)

  const toggleSeries = (key: SeriesKey) => {
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const activeHabits = HABIT_META.filter((h) => visible[h.key])
  const activeConds = CONDITION_META.filter((c) => visible[c.key])

  // SVG Layout Geometry
  const W = 880
  const H = 290
  const padL = 52
  const showRightAxis =
    (mode === 'combo' || mode === 'line') && activeConds.length > 0
  const padR = showRightAxis ? 60 : 22
  const padT = 24
  const padB = 34
  const plotW = W - padL - padR
  const plotH = H - padT - padB

  let maxVal = 60
  if (mode === 'combo' || mode === 'stacked') {
    seriesData.forEach((d) => {
      const stackSum = activeHabits.reduce((acc, h) => acc + d[h.field], 0)
      maxVal = Math.max(maxVal, stackSum, goals.daily_target_min)
    })
  } else {
    seriesData.forEach((d) => {
      activeHabits.forEach((h) => {
        maxVal = Math.max(maxVal, d[h.field])
      })
    })
  }
  const yStep = maxVal > 240 ? 60 : maxVal > 120 ? 45 : 30
  const yMax = Math.ceil((maxVal + 12) / yStep) * yStep

  const yTicks: number[] = []
  for (let v = 0; v <= yMax; v += yStep) {
    yTicks.push(v)
  }

  const colSlot = plotW / Math.max(1, seriesData.length)
  const xCenter = (i: number) => padL + colSlot * (i + 0.5)
  const yPos = (val: number) => padT + plotH - (val / yMax) * plotH
  const yPosScore = (sc: number) => padT + plotH - (Math.min(10, Math.max(0, sc)) / 10) * plotH

  const labelStep = range <= 7 ? 1 : range <= 14 ? 2 : 5
  const selectedTotal = getTotalActivityMin(selectedDay)

  const currentHint = CHART_MODES.find((m) => m.id === mode)?.hint ?? ''

  return (
    <section
      className="rounded-2xl border p-4 sm:p-5 space-y-4 shadow-sm"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      {/* Header: Chart Mode Tabs + Period Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          className="inline-flex flex-wrap rounded-xl border p-1 gap-0.5"
          style={{
            backgroundColor: 'var(--surface-subtle)',
            borderColor: 'var(--border)',
          }}
        >
          {CHART_MODES.map((m) => {
            const active = mode === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className="px-2.5 py-1.5 rounded-lg text-xs transition-colors"
                style={{
                  backgroundColor: active ? 'var(--primary)' : 'transparent',
                  color: active ? 'var(--primary-fg)' : 'var(--fg-muted)',
                  fontWeight: active ? 700 : 500,
                }}
              >
                {m.label}
              </button>
            )
          })}
        </div>

        <div
          className="inline-flex rounded-xl border p-1 gap-0.5"
          style={{
            backgroundColor: 'var(--surface-subtle)',
            borderColor: 'var(--border)',
          }}
        >
          {([7, 14, 30] as const).map((days) => {
            const active = range === days
            return (
              <button
                key={days}
                type="button"
                onClick={() => setRange(days)}
                className="px-2.5 py-1 rounded-lg text-xs transition-colors"
                style={{
                  backgroundColor: active ? 'var(--primary)' : 'transparent',
                  color: active ? 'var(--primary-fg)' : 'var(--fg-muted)',
                  fontWeight: active ? 700 : 500,
                }}
              >
                {days}日間
              </button>
            )
          })}
        </div>
      </div>

      {/* Interactive Series Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {HABIT_META.map((h) => (
            <button
              key={h.key}
              type="button"
              onClick={() => toggleSeries(h.key)}
              className="px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-opacity"
              style={{
                backgroundColor: h.softBg,
                borderColor: h.color,
                opacity: visible[h.key] ? 1 : 0.35,
              }}
            >
              <span
                className="w-2 h-2 rounded-sm"
                style={{ backgroundColor: h.color }}
              />
              {h.emoji} {h.shortLabel}
            </button>
          ))}
          <span
            className="w-px h-4 mx-0.5"
            style={{ backgroundColor: 'var(--border-strong)' }}
          />
          {CONDITION_META.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => toggleSeries(c.key)}
              className="px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-opacity"
              style={{
                backgroundColor: c.softBg,
                borderColor: c.color,
                opacity: visible[c.key] ? 1 : 0.35,
              }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: c.color }}
              />
              {c.emoji} {c.shortLabel}
            </button>
          ))}
        </div>
        <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
          {currentHint}
        </span>
      </div>

      {/* Main SVG Chart */}
      <div
        className="rounded-2xl border p-3 overflow-x-auto"
        style={{
          backgroundColor: 'var(--surface-subtle)',
          borderColor: 'var(--border)',
        }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[540px] h-[270px] sm:h-[290px] block"
          role="img"
          aria-label="習慣時間と睡眠・心身コンディションの日次推移グラフ"
        >
          {/* Selected column subtle highlight */}
          <rect
            x={padL + colSlot * effectiveSelectedIdx}
            y={padT}
            width={colSlot}
            height={plotH}
            rx={6}
            fill="var(--primary)"
            opacity={0.09}
          />

          {/* Horizontal Grid + Left Axis */}
          {yTicks.map((v) => {
            const y = yPos(v)
            return (
              <g key={v}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                  strokeDasharray={v === 0 ? undefined : '4 4'}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="var(--fg-muted)"
                  fontSize={12}
                  fontFamily="ui-monospace, monospace"
                >
                  {v}m
                </text>
              </g>
            )
          })}

          {/* Daily Target Line in stacked mode */}
          {mode === 'stacked' && yMax >= goals.daily_target_min && (
            <g>
              <line
                x1={padL}
                y1={yPos(goals.daily_target_min)}
                x2={W - padR}
                y2={yPos(goals.daily_target_min)}
                stroke="var(--success)"
                strokeWidth={1.6}
                strokeDasharray="6 4"
              />
              <text
                x={W - padR - 4}
                y={yPos(goals.daily_target_min) - 6}
                textAnchor="end"
                fill="var(--success)"
                fontSize={12}
                fontWeight={700}
              >
                目標 {goals.daily_target_min}m
              </text>
            </g>
          )}

          {/* Right Axis (0, 5, 10 h/点) */}
          {showRightAxis &&
            [0, 5, 10].map((sc) => {
              const y = yPosScore(sc)
              return (
                <text
                  key={sc}
                  x={W - padR + 8}
                  y={y + 4}
                  textAnchor="start"
                  fill="var(--chart-mental)"
                  fontSize={12}
                  fontFamily="ui-monospace, monospace"
                >
                  {sc}h/点
                </text>
              )
            })}

          {/* Stacked Bars (combo & stacked modes) */}
          {(mode === 'combo' || mode === 'stacked') &&
            seriesData.map((d, i) => {
              const barW = Math.max(8, Math.min(34, colSlot * 0.62))
              const cx = xCenter(i)
              const bx = cx - barW / 2
              const isSel = i === effectiveSelectedIdx
              const barOpacity =
                mode === 'combo' ? (isSel ? 0.95 : 0.72) : isSel ? 1 : 0.85
              let cum = 0

              return (
                <g key={d.log_date}>
                  {activeHabits.map((h) => {
                    const v = d[h.field]
                    if (v <= 0) return null
                    const yTop = yPos(cum + v)
                    const yBot = yPos(cum)
                    const segH = Math.max(1.5, yBot - yTop)
                    cum += v
                    return (
                      <rect
                        key={h.key}
                        x={bx}
                        y={yTop}
                        width={barW}
                        height={segH}
                        rx={2}
                        fill={h.color}
                        opacity={barOpacity}
                      />
                    )
                  })}
                  {isSel && cum > 0 && (
                    <text
                      x={cx}
                      y={yPos(cum) - 6}
                      textAnchor="middle"
                      fill="var(--fg)"
                      fontSize={12}
                      fontWeight={700}
                      fontFamily="ui-monospace, monospace"
                    >
                      {cum}m
                    </text>
                  )}
                </g>
              )
            })}

          {/* Grouped Bars */}
          {mode === 'grouped' &&
            activeHabits.length > 0 &&
            seriesData.map((d, i) => {
              const groupW = colSlot * 0.78
              const subW = Math.max(
                3,
                (groupW - (activeHabits.length - 1) * 1.5) / activeHabits.length
              )
              const startX = xCenter(i) - groupW / 2
              const isSel = i === effectiveSelectedIdx

              return (
                <g key={d.log_date}>
                  {activeHabits.map((h, hIdx) => {
                    const v = d[h.field]
                    if (v <= 0) return null
                    const bx = startX + hIdx * (subW + 1.5)
                    const by = yPos(v)
                    const bh = Math.max(2, yPos(0) - by)
                    return (
                      <rect
                        key={h.key}
                        x={bx}
                        y={by}
                        width={subW}
                        height={bh}
                        rx={2}
                        fill={h.color}
                        opacity={isSel ? 1 : 0.82}
                      />
                    )
                  })}
                </g>
              )
            })}

          {/* Line Chart for Habits */}
          {mode === 'line' &&
            activeHabits.map((h) => {
              const pts = seriesData
                .map((d, i) => `${xCenter(i).toFixed(1)},${yPos(d[h.field]).toFixed(1)}`)
                .join(' ')
              return (
                <g key={h.key}>
                  <polyline
                    fill="none"
                    stroke={h.color}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pts}
                  />
                  {seriesData.map((d, i) => {
                    const isSel = i === effectiveSelectedIdx
                    return (
                      <circle
                        key={d.log_date}
                        cx={xCenter(i)}
                        cy={yPos(d[h.field])}
                        r={isSel ? 5 : range <= 14 ? 3 : 2}
                        fill={h.color}
                        stroke="var(--surface)"
                        strokeWidth={isSel ? 2 : 1}
                      />
                    )
                  })}
                </g>
              )
            })}

          {/* Sleep / Mental / Physical Overlay Lines (combo & line) */}
          {(mode === 'combo' || mode === 'line') &&
            activeConds.map((c) => {
              const pts = seriesData
                .map(
                  (d, i) =>
                    `${xCenter(i).toFixed(1)},${yPosScore(Number(d[c.field])).toFixed(1)}`
                )
                .join(' ')
              return (
                <g key={c.key}>
                  <polyline
                    fill="none"
                    stroke={c.color}
                    strokeWidth={2.4}
                    strokeDasharray="5 3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pts}
                  />
                  {seriesData.map((d, i) => {
                    const cx = xCenter(i)
                    const cy = yPosScore(Number(d[c.field]))
                    const isSel = i === effectiveSelectedIdx
                    const sz = isSel ? 5.6 : range <= 14 ? 3.6 : 2.6
                    const diamond = `${cx.toFixed(1)},${(cy - sz).toFixed(1)} ${(cx + sz).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + sz).toFixed(1)} ${(cx - sz).toFixed(1)},${cy.toFixed(1)}`
                    return (
                      <polygon
                        key={d.log_date}
                        points={diamond}
                        fill={c.color}
                        stroke="var(--surface)"
                        strokeWidth={isSel ? 1.8 : 1}
                      />
                    )
                  })}
                </g>
              )
            })}

          {/* X-Axis Labels */}
          {seriesData.map((d, i) => {
            const isSel = i === effectiveSelectedIdx
            if (i % labelStep !== 0 && i !== seriesData.length - 1 && !isSel) {
              return null
            }
            return (
              <text
                key={d.log_date}
                x={xCenter(i)}
                y={H - 10}
                textAnchor="middle"
                fill={isSel ? 'var(--primary)' : 'var(--fg-muted)'}
                fontSize={12}
                fontWeight={isSel ? 700 : 400}
                fontFamily="ui-monospace, monospace"
              >
                {formatDateShort(d.log_date)}
              </text>
            )
          })}

          {/* Interactive Hit Zones */}
          {seriesData.map((d, i) => (
            <rect
              key={`hit-${d.log_date}`}
              x={padL + colSlot * i}
              y={padT}
              width={colSlot}
              height={plotH + 22}
              fill="transparent"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setSelectedDateISO(d.log_date)}
              onClick={() => setSelectedDateISO(d.log_date)}
            />
          ))}
        </svg>
      </div>

      {/* Selected Day Spotlight + Linked Journal */}
      <div
        className="rounded-2xl border p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center"
        style={{
          backgroundColor: 'var(--surface-subtle)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="md:col-span-7 space-y-2 md:border-r md:pr-3.5" style={{ borderColor: 'var(--border)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold font-mono">
              {formatDateJa(selectedDay.log_date)}
            </span>
            <div className="flex items-center gap-2">
              <span
                className="px-2 py-0.5 rounded-full text-xs font-mono font-bold"
                style={{
                  backgroundColor: 'var(--soft-primary)',
                  color: 'var(--primary)',
                }}
              >
                合計 {formatHoursMins(selectedTotal)}
              </span>
              <button
                type="button"
                onClick={() => onSelectEditDate(selectedDay.log_date)}
                className="px-2 py-0.5 rounded-md text-xs font-semibold border hover:opacity-80"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                この日を編集
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 text-center">
            {HABIT_META.map((h) => (
              <div
                key={h.key}
                className="rounded-lg py-1.5 px-1"
                style={{ backgroundColor: h.softBg }}
              >
                <div className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  {h.shortLabel}
                </div>
                <div className="text-xs font-bold font-mono">
                  {selectedDay[h.field]}m
                </div>
              </div>
            ))}
            <div
              className="rounded-lg py-1.5 px-1"
              style={{ backgroundColor: 'var(--soft-sleep)' }}
            >
              <div className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                😴眠
              </div>
              <div className="text-xs font-bold font-mono">
                {Number(selectedDay.sleep_hours).toFixed(1)}h
              </div>
            </div>
            <div
              className="rounded-lg py-1.5 px-1"
              style={{ backgroundColor: 'var(--soft-mental)' }}
            >
              <div className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                🧠心
              </div>
              <div className="text-xs font-bold font-mono">
                {selectedDay.mental_score}点
              </div>
            </div>
            <div
              className="rounded-lg py-1.5 px-1"
              style={{ backgroundColor: 'var(--soft-physical)' }}
            >
              <div className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                💪体
              </div>
              <div className="text-xs font-bold font-mono">
                {selectedDay.physical_score}点
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold">✍️ 選択日の感想 &amp; 取り組みメモ</span>
            <span
              className="px-2 py-0.5 rounded-full border text-xs"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              {selectedDay.mood}
            </span>
          </div>
          {HABIT_META.some((h) => selectedDay.habit_details?.[h.key]) && (
            <div className="flex flex-wrap gap-1">
              {HABIT_META.map((h) => {
                const txt = selectedDay.habit_details?.[h.key]
                if (!txt) return null
                return (
                  <span
                    key={h.key}
                    className="px-2 py-0.5 rounded-md text-xs border"
                    style={{
                      backgroundColor: h.softBg,
                      borderColor: h.color,
                      color: 'var(--fg)',
                    }}
                  >
                    {h.emoji} {txt}
                  </span>
                )
              })}
            </div>
          )}
          {MEAL_META.some((m) => selectedDay.meals?.[m.key]) && (
            <div className="flex flex-wrap gap-1">
              {MEAL_META.map((m) => {
                const txt = selectedDay.meals?.[m.key]
                if (!txt) return null
                return (
                  <span
                    key={m.key}
                    className="px-2 py-0.5 rounded-md text-xs border"
                    style={{
                      backgroundColor: m.softBg,
                      borderColor: m.color,
                      color: 'var(--fg)',
                    }}
                  >
                    {m.emoji} {m.label}: {txt}
                  </span>
                )
              })}
            </div>
          )}
          <p
            className="text-xs rounded-xl p-2.5 leading-relaxed min-h-[54px]"
            style={{
              backgroundColor: 'var(--surface)',
              color: selectedDay.note ? 'var(--fg)' : 'var(--fg-muted)',
            }}
          >
            {selectedDay.note || 'この日の感想はまだ記録されていません。'}
          </p>
        </div>
      </div>
    </section>
  )
}
