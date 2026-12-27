export type HabitKey = 'reading' | 'exercise' | 'it' | 'lang' | 'cert'
export type ConditionKey = 'sleep' | 'mental' | 'physical'
export type SeriesKey = HabitKey | ConditionKey
export type ChartMode = 'combo' | 'stacked' | 'grouped' | 'line'

export type HabitDetails = Partial<Record<HabitKey, string>>
export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type MealLog = Partial<Record<MealKey, string>>

export interface DailyLog {
  log_date: string // YYYY-MM-DD
  reading_min: number
  exercise_min: number
  it_min: number
  lang_min: number
  cert_min: number
  sleep_hours: number
  mental_score: number
  physical_score: number
  mood: string
  note: string
  habit_details?: HabitDetails
  meals?: MealLog
}

export interface UserGoals {
  daily_target_min: number
  weekly_reading_min: number
  weekly_exercise_min: number
  weekly_it_min: number
  weekly_lang_min: number
  weekly_cert_min: number
  target_sleep_hours: number
}

export const DEFAULT_GOALS: UserGoals = {
  daily_target_min: 180,
  weekly_reading_min: 240,
  weekly_exercise_min: 180,
  weekly_it_min: 420,
  weekly_lang_min: 180,
  weekly_cert_min: 360,
  target_sleep_hours: 7.5,
}

export const MOOD_OPTIONS = [
  '🔥 最高',
  '😆 順調',
  '🙂 ふつう',
  '😮‍💨 イマイチ',
  '😫 ツライ',
] as const

export interface HabitMeta {
  key: HabitKey
  field: keyof Pick<
    DailyLog,
    'reading_min' | 'exercise_min' | 'it_min' | 'lang_min' | 'cert_min'
  >
  goalField: keyof Pick<
    UserGoals,
    | 'weekly_reading_min'
    | 'weekly_exercise_min'
    | 'weekly_it_min'
    | 'weekly_lang_min'
    | 'weekly_cert_min'
  >
  label: string
  shortLabel: string
  emoji: string
  sourceHint: string
  color: string
  softBg: string
}

export const HABIT_META: HabitMeta[] = [
  {
    key: 'reading',
    field: 'reading_min',
    goalField: 'weekly_reading_min',
    label: '読書時間',
    shortLabel: '読書',
    emoji: '📚',
    sourceHint: 'Kindle / 紙の本',
    color: 'var(--chart-reading)',
    softBg: 'var(--soft-reading)',
  },
  {
    key: 'exercise',
    field: 'exercise_min',
    goalField: 'weekly_exercise_min',
    label: '運動時間',
    shortLabel: '運動',
    emoji: '🏃',
    sourceHint: 'Health / ラン・筋トレ',
    color: 'var(--chart-exercise)',
    softBg: 'var(--soft-exercise)',
  },
  {
    key: 'it',
    field: 'it_min',
    goalField: 'weekly_it_min',
    label: 'ITスキル勉強',
    shortLabel: 'IT',
    emoji: '💻',
    sourceHint: 'VS Code / 開発学習',
    color: 'var(--chart-it)',
    softBg: 'var(--soft-it)',
  },
  {
    key: 'lang',
    field: 'lang_min',
    goalField: 'weekly_lang_min',
    label: '言語学習',
    shortLabel: '言語',
    emoji: '🗣️',
    sourceHint: 'Anki / 英語Podcast',
    color: 'var(--chart-lang)',
    softBg: 'var(--soft-lang)',
  },
  {
    key: 'cert',
    field: 'cert_min',
    goalField: 'weekly_cert_min',
    label: '資格勉強',
    shortLabel: '資格',
    emoji: '🎓',
    sourceHint: '参考書 / 過去問演習',
    color: 'var(--chart-cert)',
    softBg: 'var(--soft-cert)',
  },
]

export interface ConditionMeta {
  key: ConditionKey
  field: keyof Pick<DailyLog, 'sleep_hours' | 'mental_score' | 'physical_score'>
  label: string
  shortLabel: string
  emoji: string
  unit: string
  color: string
  softBg: string
}

export const CONDITION_META: ConditionMeta[] = [
  {
    key: 'sleep',
    field: 'sleep_hours',
    label: '睡眠時間',
    shortLabel: '睡眠',
    emoji: '😴',
    unit: 'h',
    color: 'var(--chart-sleep)',
    softBg: 'var(--soft-sleep)',
  },
  {
    key: 'mental',
    field: 'mental_score',
    label: 'メンタル',
    shortLabel: '心',
    emoji: '🧠',
    unit: '点',
    color: 'var(--chart-mental)',
    softBg: 'var(--soft-mental)',
  },
  {
    key: 'physical',
    field: 'physical_score',
    label: '体調',
    shortLabel: '体',
    emoji: '💪',
    unit: '点',
    color: 'var(--chart-physical)',
    softBg: 'var(--soft-physical)',
  },
]

export interface MealMeta {
  key: MealKey
  label: string
  emoji: string
  placeholder: string
  color: string
  softBg: string
}

export const MEAL_META: MealMeta[] = [
  {
    key: 'breakfast',
    label: '朝食',
    emoji: '🌅',
    placeholder: 'オートミール、目玉焼き、コーヒー など',
    color: 'var(--chart-lang)',
    softBg: 'var(--soft-lang)',
  },
  {
    key: 'lunch',
    label: '昼食',
    emoji: '☀️',
    placeholder: '鶏むね肉の定食、パスタ、サラダ など',
    color: 'var(--chart-exercise)',
    softBg: 'var(--soft-exercise)',
  },
  {
    key: 'dinner',
    label: '夕食',
    emoji: '🌙',
    placeholder: '鮭の塩焼き、味噌汁、玄米 など',
    color: 'var(--chart-reading)',
    softBg: 'var(--soft-reading)',
  },
  {
    key: 'snack',
    label: '間食',
    emoji: '🍪',
    placeholder: 'プロテイン、ナッツ、チョコ など',
    color: 'var(--chart-cert)',
    softBg: 'var(--soft-cert)',
  },
]

export function getTotalActivityMin(log: DailyLog): number {
  return (
    log.reading_min +
    log.exercise_min +
    log.it_min +
    log.lang_min +
    log.cert_min
  )
}

export function formatHoursMins(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes))
  const h = Math.floor(safe / 60)
  const m = safe % 60
  if (h === 0) return `${m}m`
  return `${h}h ${String(m).padStart(2, '0')}m`
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getTodayISO(): string {
  return formatDateISO(new Date())
}

export function shiftDateISO(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + deltaDays)
  return formatDateISO(dt)
}

const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土']

export function formatDateJa(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return `${m}月${d}日 (${WEEKDAYS_JA[dt.getDay()]})`
}

export function formatDateShort(iso: string): string {
  const [, m, d] = iso.split('-')
  return `${m}/${d}`
}

export function createEmptyLog(logDate: string): DailyLog {
  return {
    log_date: logDate,
    reading_min: 0,
    exercise_min: 0,
    it_min: 0,
    lang_min: 0,
    cert_min: 0,
    sleep_hours: 7.0,
    mental_score: 7,
    physical_score: 7,
    mood: '🙂 ふつう',
    note: '',
    habit_details: {},
    meals: {},
  }
}

export function generateSampleLogs(anchorDateISO: string): DailyLog[] {
  const presets: Array<Omit<DailyLog, 'log_date'>> = [
    { reading_min: 30, exercise_min: 20, it_min: 50, lang_min: 20, cert_min: 45, sleep_hours: 7.0, mental_score: 7, physical_score: 7, mood: '🙂 ふつう', note: '朝の15分読書からスタート。週の立ち上がりが安定してきた。' },
    { reading_min: 25, exercise_min: 30, it_min: 55, lang_min: 20, cert_min: 50, sleep_hours: 7.5, mental_score: 8, physical_score: 8, mood: '😆 順調', note: 'ランニング後にシャワーを浴びてすぐ資格＆ITに入るルーティンがハマった。' },
    { reading_min: 35, exercise_min: 0, it_min: 45, lang_min: 25, cert_min: 40, sleep_hours: 6.5, mental_score: 7, physical_score: 6, mood: '🙂 ふつう', note: '筋肉痛のため運動は休養日。英語シャドーイングを長めに実施。' },
    { reading_min: 30, exercise_min: 25, it_min: 65, lang_min: 20, cert_min: 55, sleep_hours: 7.0, mental_score: 8, physical_score: 7, mood: '😆 順調', note: 'ITと資格の知識がつながってきて理解スピードが上がった実感あり。' },
    { reading_min: 20, exercise_min: 15, it_min: 40, lang_min: 15, cert_min: 30, sleep_hours: 5.5, mental_score: 5, physical_score: 5, mood: '😫 ツライ', note: '睡眠5.5時間で眠気が強かった。やはり7時間確保が大事。' },
    { reading_min: 50, exercise_min: 45, it_min: 95, lang_min: 35, cert_min: 90, sleep_hours: 8.0, mental_score: 9, physical_score: 9, mood: '🔥 最高', note: '8時間睡眠＋朝ロングラン＋資格90分＋開発演習。一気に伸びた日！' },
    { reading_min: 45, exercise_min: 30, it_min: 80, lang_min: 30, cert_min: 75, sleep_hours: 7.5, mental_score: 8, physical_score: 8, mood: '😆 順調', note: '英語ニュースが前よりスッと聞き取れて嬉しい。資格模試も合格圏。' },
    { reading_min: 30, exercise_min: 25, it_min: 60, lang_min: 20, cert_min: 45, sleep_hours: 7.0, mental_score: 7, physical_score: 7, mood: '🙂 ふつう', note: '月曜からIT60分・資格45分をキープできたのは大きい。' },
    { reading_min: 40, exercise_min: 30, it_min: 65, lang_min: 25, cert_min: 55, sleep_hours: 7.5, mental_score: 8, physical_score: 8, mood: '😆 順調', note: '睡眠7.5時間で頭がクリア。読書が面白くて予定より10分延長。' },
    { reading_min: 25, exercise_min: 0, it_min: 50, lang_min: 20, cert_min: 35, sleep_hours: 6.0, mental_score: 6, physical_score: 5, mood: '😮‍💨 イマイチ', note: '睡眠6時間でややだるい。運動は休んだが学習の連続記録は死守。' },
    { reading_min: 35, exercise_min: 35, it_min: 70, lang_min: 25, cert_min: 60, sleep_hours: 7.5, mental_score: 8, physical_score: 8, mood: '😆 順調', note: '朝活で先に運動と資格を済ませたので夜の時間も余裕ができた！' },
    { reading_min: 40, exercise_min: 25, it_min: 65, lang_min: 30, cert_min: 50, sleep_hours: 7.0, mental_score: 8, physical_score: 7, mood: '😆 順調', note: '夜の時間を有効活用。英語リスニングと資格の復習を完走。' },
    { reading_min: 55, exercise_min: 45, it_min: 105, lang_min: 40, cert_min: 90, sleep_hours: 8.5, mental_score: 9, physical_score: 9, mood: '🔥 最高', note: '8.5時間たっぷり睡眠！全項目ベストの合計5時間半超えを達成。' },
    { reading_min: 35, exercise_min: 30, it_min: 75, lang_min: 30, cert_min: 60, sleep_hours: 7.5, mental_score: 8, physical_score: 8, mood: '😆 順調', note: '7時間半しっかり寝たおかげで、走ってから資格過去問とIT勉強まで集中できた！', habit_details: { reading: 'Kindle 技術書 1章', exercise: '朝ランニング 5km', it: 'Next.js + Supabase 実装', lang: '英語Podcast シャドーイング', cert: '過去問演習 1セット' }, meals: { breakfast: 'オートミール・バナナ・コーヒー', lunch: '鶏むね肉の生姜焼き定食', dinner: '鮭の塩焼き・味噌汁・サラダ', snack: 'プロテイン・素焼きナッツ' } },
  ]

  return presets.map((p, idx) => ({
    log_date: shiftDateISO(anchorDateISO, idx - (presets.length - 1)),
    ...p,
  }))
}
