'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Mic,
  MicOff,
  Sparkles,
  Check,
  Calendar,
} from 'lucide-react'
import {
  HABIT_META,
  MEAL_META,
  MOOD_OPTIONS,
  type DailyLog,
  type HabitKey,
  type MealKey,
  type UserGoals,
  formatDateJa,
  formatHoursMins,
  getTodayISO,
  getTotalActivityMin,
  shiftDateISO,
} from '@/lib/types'
import {
  getDefaultMealKeyForNow,
  parseMealsFromTranscript,
  parseVoiceTranscript,
} from '@/lib/voice-parser'

interface TodayPanelProps {
  log: DailyLog
  goals: UserGoals
  onChangeDate: (iso: string) => void
  onUpdateLog: (patch: Partial<DailyLog>) => void
}

interface BrowserSpeechRecognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean
    0: { transcript: string }
  }>
}

const VOICE_EXAMPLES = [
  {
    label: '好調な日の例',
    text: '今日は7時間半寝て体調8点、メンタル9点。資格勉強60分、IT勉強45分、読書30分、ランニング30分、英語20分やった！朝しっかり寝たから過去問がはかどった。',
  },
  {
    label: '忙しい日の例',
    text: '昨夜は6時間睡眠で体調6点、メンタル7点。運動は休みにして、資格45分と読書15分、英語15分だけなんとか続けた！',
  },
]

export function TodayPanel({
  log,
  goals,
  onChangeDate,
  onUpdateLog,
}: TodayPanelProps) {
  const [isListening, setIsListening] = useState(false)
  const [listeningHabitKey, setListeningHabitKey] = useState<HabitKey | null>(null)
  const [listeningMealTarget, setListeningMealTarget] = useState<MealKey | 'all' | null>(null)
  const [mealVoiceStatus, setMealVoiceStatus] = useState<string | null>(null)
  const [speechSupported, setSpeechSupported] = useState(true)
  const [transcript, setTranscript] = useState('')
  const [detectedBadges, setDetectedBadges] = useState<string[]>([])
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null)
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null)
  const habitRecognitionRef = useRef<BrowserSpeechRecognition | null>(null)
  const mealRecognitionRef = useRef<BrowserSpeechRecognition | null>(null)

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition
    }
    if (!w.SpeechRecognition && !w.webkitSpeechRecognition) {
      setSpeechSupported(false)
    }
    return () => {
      recognitionRef.current?.stop()
      habitRecognitionRef.current?.stop()
      mealRecognitionRef.current?.stop()
    }
  }, [])

  const applyVoiceText = (rawText: string) => {
    const trimmed = rawText.trim()
    if (!trimmed) return
    const result = parseVoiceTranscript(trimmed)
    onUpdateLog(result.patch)
    setDetectedBadges(result.detectedFields)
    setVoiceMessage(
      result.detectedFields.length > 0
        ? `${result.detectedFields.length}項目を自動反映しました`
        : '感想として反映しました'
    )
  }

  const toggleVoiceRecognition = () => {
    if (isListening) {
      recognitionRef.current?.stop()
      setIsListening(false)
      return
    }
    habitRecognitionRef.current?.stop()
    setListeningHabitKey(null)
    mealRecognitionRef.current?.stop()
    setListeningMealTarget(null)

    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition
    }
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition
    if (!SpeechRec) {
      setSpeechSupported(false)
      setVoiceMessage(
        'このブラウザは音声認識に未対応です。下のテキスト欄またはサンプルボタンをお試しください。'
      )
      return
    }

    const recognition = new SpeechRec()
    recognition.lang = 'ja-JP'
    recognition.continuous = true
    recognition.interimResults = true

    let latestText = ''
    recognition.onresult = (event) => {
      let combined = ''
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript
      }
      latestText = combined
      setTranscript(combined)
    }

    recognition.onerror = (event) => {
      setIsListening(false)
      if (event.error === 'not-allowed') {
        setVoiceMessage('マイク権限が拒否されました。ブラウザ設定でマイクを許可してください。')
      } else {
        setVoiceMessage(`音声認識エラー (${event.error})`)
      }
    }

    recognition.onend = () => {
      setIsListening(false)
      if (latestText.trim()) {
        applyVoiceText(latestText)
      }
    }

    recognitionRef.current = recognition
    setVoiceMessage('聞き取り中… 話し終えたらもう一度ボタンを押してください')
    setDetectedBadges([])
    setTranscript('')
    setIsListening(true)
    recognition.start()
  }

  const adjustHabit = (key: HabitKey, delta: number) => {
    const meta = HABIT_META.find((m) => m.key === key)
    if (!meta) return
    const nextVal = Math.max(0, Math.min(1440, log[meta.field] + delta))
    onUpdateLog({ [meta.field]: nextVal })
  }

  const updateHabitDetail = (key: HabitKey, value: string) => {
    onUpdateLog({
      habit_details: {
        ...(log.habit_details ?? {}),
        [key]: value,
      },
    })
  }

  const toggleHabitVoice = (key: HabitKey) => {
    if (listeningHabitKey === key) {
      habitRecognitionRef.current?.stop()
      setListeningHabitKey(null)
      return
    }
    habitRecognitionRef.current?.stop()
    recognitionRef.current?.stop()
    mealRecognitionRef.current?.stop()
    setIsListening(false)
    setListeningMealTarget(null)

    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition
    }
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition
    if (!SpeechRec) {
      setSpeechSupported(false)
      setVoiceMessage('このブラウザは音声認識に未対応です。テキストで直接入力できます。')
      return
    }

    const recognition = new SpeechRec()
    recognition.lang = 'ja-JP'
    recognition.continuous = false
    recognition.interimResults = true

    let latest = ''
    recognition.onresult = (event) => {
      let combined = ''
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript
      }
      latest = combined.trim()
      if (latest) {
        updateHabitDetail(key, latest)
      }
    }

    recognition.onerror = (event) => {
      setListeningHabitKey(null)
      if (event.error === 'not-allowed') {
        setVoiceMessage('マイク権限が拒否されました。ブラウザ設定でマイクを許可してください。')
      }
    }

    recognition.onend = () => {
      setListeningHabitKey(null)
      if (latest) {
        updateHabitDetail(key, latest)
      }
    }

    habitRecognitionRef.current = recognition
    setListeningHabitKey(key)
    recognition.start()
  }

  const updateMeal = (key: MealKey, value: string) => {
    onUpdateLog({
      meals: {
        ...(log.meals ?? {}),
        [key]: value,
      },
    })
  }

  const toggleMealVoice = (target: MealKey | 'all') => {
    if (listeningMealTarget === target) {
      mealRecognitionRef.current?.stop()
      setListeningMealTarget(null)
      return
    }
    mealRecognitionRef.current?.stop()
    habitRecognitionRef.current?.stop()
    recognitionRef.current?.stop()
    setIsListening(false)
    setListeningHabitKey(null)

    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition
    }
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition
    if (!SpeechRec) {
      setSpeechSupported(false)
      setMealVoiceStatus('このブラウザは音声認識に未対応です。テキストで直接入力できます。')
      return
    }

    const recognition = new SpeechRec()
    recognition.lang = 'ja-JP'
    recognition.continuous = target === 'all'
    recognition.interimResults = true

    let latest = ''
    recognition.onresult = (event) => {
      let combined = ''
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript
      }
      latest = combined.trim()
      if (latest && target !== 'all') {
        updateMeal(target, latest)
      } else if (latest && target === 'all') {
        setMealVoiceStatus(`聞き取り中: 「${latest}」`)
      }
    }

    recognition.onerror = (event) => {
      setListeningMealTarget(null)
      if (event.error === 'not-allowed') {
        setMealVoiceStatus('マイク権限が拒否されました。ブラウザ設定でマイクを許可してください。')
      } else {
        setMealVoiceStatus(`音声認識エラー (${event.error})`)
      }
    }

    recognition.onend = () => {
      setListeningMealTarget(null)
      if (!latest) return
      if (target !== 'all') {
        updateMeal(target, latest)
        const meta = MEAL_META.find((m) => m.key === target)
        setMealVoiceStatus(`${meta?.emoji ?? ''} ${meta?.label ?? ''}に反映しました`)
        return
      }
      const parsed = parseMealsFromTranscript(latest)
      if (parsed.detectedLabels.length > 0) {
        onUpdateLog({
          meals: {
            ...(log.meals ?? {}),
            ...parsed.meals,
          },
        })
        setMealVoiceStatus(`${parsed.detectedLabels.join('・')}を自動反映しました`)
      } else {
        const fallbackKey = getDefaultMealKeyForNow()
        const meta = MEAL_META.find((m) => m.key === fallbackKey)
        updateMeal(fallbackKey, latest)
        setMealVoiceStatus(
          `${meta?.emoji ?? ''}${meta?.label ?? ''}に記録しました（朝・昼・夜・間食をつけると自動振り分けされます）`
        )
      }
    }

    mealRecognitionRef.current = recognition
    setListeningMealTarget(target)
    setMealVoiceStatus(
      target === 'all'
        ? '聞き取り中… 例「朝はトースト、昼はカレー、間食にナッツ」（もう一度押すと反映）'
        : '聞き取り中… 食べたものをお話しください'
    )
    recognition.start()
  }

  const totalMin = getTotalActivityMin(log)
  const pct = Math.min(100, Math.round((totalMin / Math.max(1, goals.daily_target_min)) * 100))
  const todayISO = getTodayISO()
  const isToday = log.log_date === todayISO

  return (
    <section
      className="rounded-2xl border p-4 sm:p-5 space-y-4 shadow-sm"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      {/* Date Navigation & Daily Total */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeDate(shiftDateISO(log.log_date, -1))}
            className="p-1.5 rounded-lg border transition-colors hover:opacity-80"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              borderColor: 'var(--border)',
            }}
            aria-label="前日へ"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="px-2">
            <div className="text-xs font-medium" style={{ color: 'var(--fg-muted)' }}>
              {isToday ? '今日の記録' : '過去の記録を編集'}
            </div>
            <div className="text-sm font-bold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--primary)' }} />
              <span className="font-mono">{formatDateJa(log.log_date)}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChangeDate(shiftDateISO(log.log_date, 1))}
            className="p-1.5 rounded-lg border transition-colors hover:opacity-80"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              borderColor: 'var(--border)',
            }}
            aria-label="翌日へ"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {!isToday && (
            <button
              type="button"
              onClick={() => onChangeDate(todayISO)}
              className="ml-1 px-2 py-1 rounded-md text-xs font-semibold"
              style={{
                backgroundColor: 'var(--soft-primary)',
                color: 'var(--primary)',
              }}
            >
              今日へ
            </button>
          )}
        </div>

        <div className="text-right">
          <div className="text-xs" style={{ color: 'var(--fg-muted)' }}>
            活動合計 ({pct}%)
          </div>
          <div
            className="text-lg font-bold font-mono tabular-nums"
            style={{ color: 'var(--primary)' }}
          >
            {formatHoursMins(totalMin)}
          </div>
        </div>
      </div>

      {/* Daily Progress Bar */}
      <div
        className="h-2 rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--surface-subtle)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${pct}%`,
            backgroundColor: pct >= 100 ? 'var(--success)' : 'var(--primary)',
          }}
        />
      </div>

      {/* Voice-First 9-Item Input Card */}
      <div
        className="rounded-2xl border p-3.5 space-y-2.5"
        style={{
          backgroundColor: 'var(--soft-primary)',
          borderColor: 'var(--primary)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--primary)' }} />
              声でまとめて一括入力
            </div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
              読書・運動・IT・言語・資格・睡眠・心身点数・食事・感想を一発反映
            </div>
          </div>
          <button
            type="button"
            onClick={toggleVoiceRecognition}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-transform active:scale-95 ${
              isListening ? 'animate-pulse' : ''
            }`}
            style={{
              backgroundColor: isListening ? 'var(--danger)' : 'var(--primary)',
              color: 'var(--primary-fg)',
            }}
          >
            {isListening ? (
              <>
                <MicOff className="w-3.5 h-3.5" /> 停止して反映
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" /> 声で入力
              </>
            )}
          </button>
        </div>

        {/* Editable transcript / manual natural-language box */}
        <div className="flex gap-1.5">
          <input
            type="text"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyVoiceText(transcript)
            }}
            placeholder={
              speechSupported
                ? '例: 7時間半寝て体調8点、メンタル9点、資格60分、IT45分やった'
                : '音声の代わりに自然文で入力して「反映」を押せます'
            }
            className="flex-1 min-w-0 rounded-xl border px-3 py-2 text-xs focus:outline-none"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--fg)',
            }}
          />
          <button
            type="button"
            onClick={() => applyVoiceText(transcript)}
            disabled={!transcript.trim()}
            className="px-3 py-2 rounded-xl text-xs font-semibold shrink-0 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--surface)',
              border: '1px solid var(--border-strong)',
              color: 'var(--fg)',
            }}
          >
            反映
          </button>
        </div>

        {/* Quick Voice Examples */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
            お試し:
          </span>
          {VOICE_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setTranscript(ex.text)
                applyVoiceText(ex.text)
              }}
              className="px-2 py-0.5 rounded-full text-xs border transition-opacity hover:opacity-80"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              ▶ {ex.label}
            </button>
          ))}
        </div>

        {voiceMessage && (
          <div className="text-xs font-medium flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--success)' }}>
              <Check className="w-3.5 h-3.5" /> {voiceMessage}
            </span>
            {detectedBadges.map((b) => (
              <span
                key={b}
                className="px-2 py-0.5 rounded-full text-xs font-mono"
                style={{
                  backgroundColor: 'var(--surface)',
                  border: '1px solid var(--border)',
                }}
              >
                {b}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Sleep, Mental & Physical Condition Strip */}
      <div className="grid grid-cols-3 gap-2">
        {/* Sleep */}
        <div
          className="rounded-xl border p-2.5 text-center space-y-1.5"
          style={{
            backgroundColor: 'var(--soft-sleep)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="text-xs font-semibold" style={{ color: 'var(--fg-muted)' }}>
            😴 睡眠時間
          </div>
          <div className="text-base font-bold font-mono tabular-nums">
            {Number(log.sleep_hours).toFixed(1)}h
          </div>
          <div className="flex justify-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateLog({
                  sleep_hours: Math.max(0, Math.round((log.sleep_hours - 0.5) * 2) / 2),
                })
              }
              className="w-7 h-6 rounded-md text-xs font-mono font-semibold hover:opacity-90"
              style={{
                backgroundColor: 'var(--soft-sleep)',
                color: 'var(--chart-sleep)',
                border: '1px solid var(--chart-sleep)',
              }}
            >
              −
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateLog({
                  sleep_hours: Math.min(24, Math.round((log.sleep_hours + 0.5) * 2) / 2),
                })
              }
              className="w-7 h-6 rounded-md text-xs font-mono font-semibold hover:opacity-90"
              style={{
                backgroundColor: 'var(--soft-sleep)',
                color: 'var(--chart-sleep)',
                border: '1px solid var(--chart-sleep)',
              }}
            >
              ＋
            </button>
          </div>
        </div>

        {/* Mental */}
        <div
          className="rounded-xl border p-2.5 text-center space-y-1.5"
          style={{
            backgroundColor: 'var(--soft-mental)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="text-xs font-semibold" style={{ color: 'var(--fg-muted)' }}>
            🧠 メンタル
          </div>
          <div className="text-base font-bold font-mono tabular-nums">
            {log.mental_score} <span className="text-xs font-normal">/10</span>
          </div>
          <div className="flex justify-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateLog({ mental_score: Math.max(1, log.mental_score - 1) })
              }
              className="w-7 h-6 rounded-md text-xs font-mono font-semibold hover:opacity-90"
              style={{
                backgroundColor: 'var(--soft-mental)',
                color: 'var(--chart-mental)',
                border: '1px solid var(--chart-mental)',
              }}
            >
              −
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateLog({ mental_score: Math.min(10, log.mental_score + 1) })
              }
              className="w-7 h-6 rounded-md text-xs font-mono font-semibold hover:opacity-90"
              style={{
                backgroundColor: 'var(--soft-mental)',
                color: 'var(--chart-mental)',
                border: '1px solid var(--chart-mental)',
              }}
            >
              ＋
            </button>
          </div>
        </div>

        {/* Physical */}
        <div
          className="rounded-xl border p-2.5 text-center space-y-1.5"
          style={{
            backgroundColor: 'var(--soft-physical)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="text-xs font-semibold" style={{ color: 'var(--fg-muted)' }}>
            💪 体調
          </div>
          <div className="text-base font-bold font-mono tabular-nums">
            {log.physical_score} <span className="text-xs font-normal">/10</span>
          </div>
          <div className="flex justify-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateLog({ physical_score: Math.max(1, log.physical_score - 1) })
              }
              className="w-7 h-6 rounded-md text-xs font-mono font-semibold hover:opacity-90"
              style={{
                backgroundColor: 'var(--soft-physical)',
                color: 'var(--chart-physical)',
                border: '1px solid var(--chart-physical)',
              }}
            >
              −
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateLog({ physical_score: Math.min(10, log.physical_score + 1) })
              }
              className="w-7 h-6 rounded-md text-xs font-mono font-semibold hover:opacity-90"
              style={{
                backgroundColor: 'var(--soft-physical)',
                color: 'var(--chart-physical)',
                border: '1px solid var(--chart-physical)',
              }}
            >
              ＋
            </button>
          </div>
        </div>
      </div>

      {/* 5 Activity Habit Rows */}
      <div className="space-y-2">
        {HABIT_META.map((h) => {
          const val = log[h.field]
          const dailyRef = Math.max(15, Math.round(goals[h.goalField] / 7))
          const barW = Math.min(100, Math.round((val / dailyRef) * 100))

          return (
            <div
              key={h.key}
              className="rounded-xl border p-2.5 space-y-2"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: h.color }}
                  />
                  <div className="text-xs font-bold truncate">
                    {h.emoji} {h.label}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustHabit(h.key, -15)}
                    className="px-1.5 py-1 rounded-md text-xs font-mono font-semibold hover:opacity-90"
                    style={{
                      backgroundColor: h.softBg,
                      color: h.color,
                      border: `1px solid ${h.color}`,
                    }}
                  >
                    -15
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    value={val}
                    onChange={(e) => {
                      const n = parseInt(e.target.value || '0', 10)
                      if (!Number.isNaN(n)) {
                        onUpdateLog({ [h.field]: Math.max(0, Math.min(1440, n)) })
                      }
                    }}
                    className="w-14 text-center py-1 rounded-md text-xs font-bold font-mono tabular-nums border focus:outline-none"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border-strong)',
                    }}
                    aria-label={`${h.label}（分）`}
                  />
                  <span className="text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>
                    m
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustHabit(h.key, 15)}
                    className="px-1.5 py-1 rounded-md text-xs font-mono font-semibold hover:opacity-90"
                    style={{
                      backgroundColor: h.softBg,
                      color: h.color,
                      border: `1px solid ${h.color}`,
                    }}
                  >
                    +15
                  </button>
                </div>
              </div>

              {/* Per-habit voice & text detail input */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleHabitVoice(h.key)}
                  className={`p-1.5 rounded-lg shrink-0 transition-all hover:opacity-90 ${
                    listeningHabitKey === h.key ? 'animate-pulse' : ''
                  }`}
                  style={{
                    backgroundColor:
                      listeningHabitKey === h.key ? 'var(--danger)' : h.softBg,
                    color: listeningHabitKey === h.key ? '#ffffff' : h.color,
                    border: `1px solid ${
                      listeningHabitKey === h.key ? 'var(--danger)' : h.color
                    }`,
                  }}
                  title={`${h.label}の内容を音声で入力`}
                  aria-label={`${h.label}の内容を音声で入力`}
                >
                  {listeningHabitKey === h.key ? (
                    <MicOff className="w-3.5 h-3.5" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" />
                  )}
                </button>
                <input
                  type="text"
                  value={log.habit_details?.[h.key] ?? ''}
                  onChange={(e) => updateHabitDetail(h.key, e.target.value)}
                  placeholder={
                    listeningHabitKey === h.key
                      ? '聞き取り中… 内容をお話しください'
                      : `${h.sourceHint}（マイクで音声入力可）`
                  }
                  className="flex-1 min-w-0 rounded-lg border px-2.5 py-1 text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor:
                      listeningHabitKey === h.key ? h.color : 'var(--border)',
                    color: 'var(--fg)',
                  }}
                  aria-label={`${h.label}の内容メモ`}
                />
              </div>

              <div
                className="h-1.5 rounded-full overflow-hidden"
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

      {/* Meals Voice & Text Log Card */}
      <div
        className="rounded-xl border p-3 space-y-2.5"
        style={{
          backgroundColor: 'var(--surface-subtle)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold">🍽️ 今日食べたもの</span>
            <div className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
              朝・昼・夜・間食を声でまとめて、または個別に記録
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleMealVoice('all')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 transition-transform active:scale-95 ${
              listeningMealTarget === 'all' ? 'animate-pulse' : ''
            }`}
            style={{
              backgroundColor:
                listeningMealTarget === 'all' ? 'var(--danger)' : 'var(--soft-primary)',
              color:
                listeningMealTarget === 'all' ? '#ffffff' : 'var(--primary)',
              border: `1px solid ${
                listeningMealTarget === 'all' ? 'var(--danger)' : 'var(--primary)'
              }`,
            }}
          >
            {listeningMealTarget === 'all' ? (
              <>
                <MicOff className="w-3.5 h-3.5" /> 停止して反映
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" /> まとめて声入力
              </>
            )}
          </button>
        </div>

        <div className="space-y-1.5">
          {MEAL_META.map((meal) => {
            const isActive = listeningMealTarget === meal.key
            return (
              <div key={meal.key} className="flex items-center gap-1.5">
                <span
                  className="text-xs font-semibold w-14 shrink-0"
                  style={{ color: 'var(--fg-muted)' }}
                >
                  {meal.emoji} {meal.label}
                </span>
                <button
                  type="button"
                  onClick={() => toggleMealVoice(meal.key)}
                  className={`p-1.5 rounded-lg shrink-0 transition-all hover:opacity-90 ${
                    isActive ? 'animate-pulse' : ''
                  }`}
                  style={{
                    backgroundColor: isActive ? 'var(--danger)' : meal.softBg,
                    color: isActive ? '#ffffff' : meal.color,
                    border: `1px solid ${isActive ? 'var(--danger)' : meal.color}`,
                  }}
                  title={`${meal.label}を音声で入力`}
                  aria-label={`${meal.label}を音声で入力`}
                >
                  {isActive ? (
                    <MicOff className="w-3.5 h-3.5" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" />
                  )}
                </button>
                <input
                  type="text"
                  value={log.meals?.[meal.key] ?? ''}
                  onChange={(e) => updateMeal(meal.key, e.target.value)}
                  placeholder={
                    isActive ? '聞き取り中… 食べたものをお話しください' : meal.placeholder
                  }
                  className="flex-1 min-w-0 rounded-lg border px-2.5 py-1 text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: isActive ? meal.color : 'var(--border)',
                    color: 'var(--fg)',
                  }}
                  aria-label={`${meal.label}の記録`}
                />
              </div>
            )
          })}
        </div>

        {mealVoiceStatus && (
          <div className="text-xs font-medium" style={{ color: 'var(--success)' }}>
            {mealVoiceStatus}
          </div>
        )}
      </div>

      {/* Mood & Reflection Journal */}
      <div
        className="rounded-xl border p-3 space-y-2.5"
        style={{
          backgroundColor: 'var(--surface-subtle)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold">✍️ 今日の気分＆感想</span>
          <span className="text-xs font-medium" style={{ color: 'var(--fg-muted)' }}>
            {log.mood}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MOOD_OPTIONS.map((m) => {
            const active = log.mood === m
            return (
              <button
                key={m}
                type="button"
                onClick={() => onUpdateLog({ mood: m })}
                className="px-2.5 py-1 rounded-full text-xs border transition-colors"
                style={{
                  backgroundColor: active ? 'var(--soft-primary)' : 'var(--surface)',
                  borderColor: active ? 'var(--primary)' : 'var(--border-strong)',
                  fontWeight: active ? 700 : 500,
                }}
              >
                {m}
              </button>
            )
          })}
        </div>

        <textarea
          rows={3}
          value={log.note}
          onChange={(e) => onUpdateLog({ note: e.target.value })}
          placeholder="今日気づいたことや感想をひとこと（声で話すと自動で入ります）..."
          className="w-full rounded-xl border p-2.5 text-xs leading-relaxed resize-none focus:outline-none"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--fg)',
          }}
        />
      </div>
    </section>
  )
}
