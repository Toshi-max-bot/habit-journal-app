import type { DailyLog } from './types'

export interface VoiceParseResult {
  patch: Partial<DailyLog>
  detectedFields: string[]
  rawTranscript: string
}

function normalizeJapaneseNumbers(input: string): string {
  return input
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/．/g, '.')
    .replace(/一時間半/g, '1.5時間')
    .replace(/二時間半/g, '2.5時間')
    .replace(/三時間半/g, '3.5時間')
    .replace(/一時間/g, '1時間')
    .replace(/二時間/g, '2時間')
    .replace(/三時間/g, '3時間')
    .replace(/([0-9]+)\s*時間半/g, (_, h) => `${Number(h) + 0.5}時間`)
    .replace(/([0-9]+)\s*時間\s*([0-9]+)\s*分/g, (_, h, m) => `${Number(h) * 60 + Number(m)}分`)
}

function extractDurationMinutes(text: string, keywords: string[]): number | null {
  for (const kw of keywords) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // Keyword followed by duration (e.g., "資格勉強60分", "ITを1.5時間")
    const reAfterMin = new RegExp(`${escaped}[^0-9。、\n]{0,14}([0-9]+)\\s*(?:分|m|min)`, 'i')
    const mAfterMin = text.match(reAfterMin)
    if (mAfterMin) return Math.min(1440, Math.max(0, parseInt(mAfterMin[1], 10)))

    const reAfterHr = new RegExp(`${escaped}[^0-9。、\n]{0,14}([0-9]+(?:\\.[0-9]+)?)\\s*(?:時間|h|hr)`, 'i')
    const mAfterHr = text.match(reAfterHr)
    if (mAfterHr) return Math.min(1440, Math.max(0, Math.round(parseFloat(mAfterHr[1]) * 60)))

    // Duration right before keyword (e.g., "30分ラン", "1時間プログラミング")
    const reBeforeMin = new RegExp(`([0-9]+)\\s*(?:分|m|min)\\s*(?:の|くらい|ぐらい)?\\s*${escaped}`, 'i')
    const mBeforeMin = text.match(reBeforeMin)
    if (mBeforeMin) return Math.min(1440, Math.max(0, parseInt(mBeforeMin[1], 10)))

    const reBeforeHr = new RegExp(`([0-9]+(?:\\.[0-9]+)?)\\s*(?:時間|h|hr)\\s*(?:の|くらい|ぐらい)?\\s*${escaped}`, 'i')
    const mBeforeHr = text.match(reBeforeHr)
    if (mBeforeHr) return Math.min(1440, Math.max(0, Math.round(parseFloat(mBeforeHr[1]) * 60)))

    // Explicit rest / zero mention (e.g., "運動は休み", "運動なし")
    const reZero = new RegExp(`${escaped}[^。、\n]{0,8}(?:休み|お休み|なし|ゼロ|0)`, 'i')
    if (reZero.test(text)) return 0
  }
  return null
}

function extractSleepHours(text: string): number | null {
  const patterns = [
    /(?:睡眠|睡眠時間)[^0-9。、\n]{0,10}([0-9]+(?:\.[0-9]+)?)\s*(?:時間|h)/i,
    /([0-9]+(?:\.[0-9]+)?)\s*(?:時間|h)\s*(?:くらい|ぐらい|ほど|しっかり)?\s*(?:寝た|寝て|寝れ|睡眠|就寝)/i,
    /(?:睡眠|寝た)[^0-9。、\n]{0,6}([0-9]+)\s*分/i,
  ]

  for (let i = 0; i < patterns.length; i++) {
    const match = text.match(patterns[i])
    if (match) {
      const val = parseFloat(match[1])
      if (i === 2) {
        const hrs = Math.round((val / 60) * 2) / 2
        return Math.min(24, Math.max(0, hrs))
      }
      return Math.min(24, Math.max(0, Math.round(val * 2) / 2))
    }
  }
  return null
}

function extractScore(text: string, keywords: string[]): number | null {
  for (const kw of keywords) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`${escaped}[^0-9。、\n]{0,10}(10|[1-9])\\s*(?:点|ポイント|\\/10)?`, 'i')
    const m = text.match(re)
    if (m) {
      return Math.min(10, Math.max(1, parseInt(m[1], 10)))
    }
  }
  return null
}

function inferMood(text: string, mental?: number): string | null {
  if (/最高|絶好調|めっちゃいい|すごく充実|ベスト/.test(text)) return '🔥 最高'
  if (/順調|達成感|集中できた|はかどった|スッキリ|嬉しい|できた/.test(text)) return '😆 順調'
  if (/ツライ|つらい|辛い|しんどい|きつい|限界/.test(text)) return '😫 ツライ'
  if (/イマイチ|いまいち|疲れ|だるい|眠い|睡眠不足|バタバタ/.test(text)) return '😮‍💨 イマイチ'
  if (/ふつう|普通|まあまあ/.test(text)) return '🙂 ふつう'
  if (typeof mental === 'number') {
    if (mental >= 9) return '🔥 最高'
    if (mental >= 7) return '😆 順調'
    if (mental >= 5) return '🙂 ふつう'
    if (mental >= 3) return '😮‍💨 イマイチ'
    return '😫 ツライ'
  }
  return null
}

export function parseVoiceTranscript(raw: string): VoiceParseResult {
  const cleaned = normalizeJapaneseNumbers(raw.trim())
  const patch: Partial<DailyLog> = {}
  const detectedFields: string[] = []

  const reading = extractDurationMinutes(cleaned, ['読書', '本を読', '本を', 'Kindle', 'キンドル'])
  if (reading !== null) {
    patch.reading_min = reading
    detectedFields.push(`📚読書 ${reading}m`)
  }

  const exercise = extractDurationMinutes(cleaned, ['運動', 'ランニング', 'ラン', '筋トレ', 'ジム', 'ウォーキング', '散歩', 'ストレッチ', '走った', 'ヨガ'])
  if (exercise !== null) {
    patch.exercise_min = exercise
    detectedFields.push(`🏃運動 ${exercise}m`)
  }

  const it = extractDurationMinutes(cleaned, ['ITスキル', 'IT勉強', 'IT', 'プログラミング', 'コーディング', 'コード', '開発', 'Python', 'TypeScript', 'VS Code'])
  if (it !== null) {
    patch.it_min = it
    detectedFields.push(`💻IT ${it}m`)
  }

  const lang = extractDurationMinutes(cleaned, ['言語学習', '言語', '英語', '英会話', '語学', 'Anki', 'Duolingo', 'シャドーイング', 'リスニング', 'ポッドキャスト'])
  if (lang !== null) {
    patch.lang_min = lang
    detectedFields.push(`🗣️言語 ${lang}m`)
  }

  const cert = extractDurationMinutes(cleaned, ['資格勉強', '資格の勉強', '資格', '過去問', '試験勉強', '模試', '参考書'])
  if (cert !== null) {
    patch.cert_min = cert
    detectedFields.push(`🎓資格 ${cert}m`)
  }

  const sleep = extractSleepHours(cleaned)
  if (sleep !== null) {
    patch.sleep_hours = sleep
    detectedFields.push(`😴睡眠 ${sleep.toFixed(1)}h`)
  }

  const mental = extractScore(cleaned, ['メンタルコンディション', 'メンタル', '気分', '心の調子', '心'])
  if (mental !== null) {
    patch.mental_score = mental
    detectedFields.push(`🧠メンタル ${mental}点`)
  }

  const physical = extractScore(cleaned, ['体調コンディション', '体調', 'フィジカル', '体の調子', '体力'])
  if (physical !== null) {
    patch.physical_score = physical
    detectedFields.push(`💪体調 ${physical}点`)
  }

  const mood = inferMood(cleaned, mental ?? undefined)
  if (mood) {
    patch.mood = mood
  }

  if (raw.trim().length > 0) {
    patch.note = raw.trim()
    detectedFields.push('✍️感想')
  }

  return {
    patch,
    detectedFields,
    rawTranscript: raw.trim(),
  }
}
