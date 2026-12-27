import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'HabitFlow — 音声＆自動収集ハビットトラッカー',
    short_name: 'HabitFlow',
    description:
      '読書・運動・IT・言語・資格・睡眠・メンタル・体調・感想を声で記録し、棒グラフや折れ線グラフで振り返れるパーソナル・ジャーナルアプリ。',
    start_url: '/',
    display: 'standalone',
    background_color: '#0f172a',
    theme_color: '#3b82f6',
    lang: 'ja',
  }
}
