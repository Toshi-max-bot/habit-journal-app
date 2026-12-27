import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'HabitFlow — 音声＆自動収集ハビットトラッカー',
  description:
    '読書・運動・IT・言語・資格・睡眠・メンタル・体調・感想を声で記録し、棒グラフや折れ線グラフで日々の変化を振り返れるジャーナリングアプリ。',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f8fafc' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1120' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ja" className="dark" suppressHydrationWarning>
      <body className="min-h-screen">{children}</body>
    </html>
  )
}
