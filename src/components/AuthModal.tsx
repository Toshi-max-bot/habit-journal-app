'use client'

import { useState } from 'react'
import { X, Mail, Lock, Sparkles } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface AuthModalProps {
  open: boolean
  onClose: () => void
  onAuthenticated: () => void
}

export function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'magic'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setMessage(null)

    try {
      const supabase = createClient()

      if (mode === 'magic') {
        const { error: err } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        })
        if (err) throw err
        setMessage('ログイン用リンクをメールに送信しました。受信箱をご確認ください。')
      } else if (mode === 'signup') {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        })
        if (err) throw err
        if (data.session) {
          onAuthenticated()
          onClose()
        } else {
          setMessage(
            '確認メールを送信しました！メール内のリンクをクリックするとクラウド同期が始まります。'
          )
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (err) throw err
        onAuthenticated()
        onClose()
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '認証中にエラーが発生しました。'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        className="w-full max-w-md rounded-2xl border p-5 space-y-4 shadow-xl"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Supabase クラウド同期</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
              ログインするとスマホ・PC間で全記録が安全に自動保存されます
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border"
            style={{ borderColor: 'var(--border)' }}
            aria-label="閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          className="grid grid-cols-3 rounded-xl border p-1 text-xs"
          style={{
            backgroundColor: 'var(--surface-subtle)',
            borderColor: 'var(--border)',
          }}
        >
          {[
            { id: 'signin' as const, label: 'ログイン' },
            { id: 'signup' as const, label: '新規登録' },
            { id: 'magic' as const, label: 'メールリンク' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id)
                setError(null)
                setMessage(null)
              }}
              className="py-1.5 rounded-lg font-semibold transition-colors"
              style={{
                backgroundColor:
                  mode === tab.id ? 'var(--primary)' : 'transparent',
                color: mode === tab.id ? 'var(--primary-fg)' : 'var(--fg-muted)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> メールアドレス
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                borderColor: 'var(--border-strong)',
              }}
            />
          </div>

          {mode !== 'magic' && (
            <div className="space-y-1">
              <label className="text-xs font-semibold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> パスワード（6文字以上）
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
                  borderColor: 'var(--border-strong)',
                }}
              />
            </div>
          )}

          {error && (
            <div
              className="rounded-xl p-2.5 text-xs font-medium border"
              style={{
                borderColor: 'var(--danger)',
                color: 'var(--danger)',
              }}
            >
              {error}
            </div>
          )}

          {message && (
            <div
              className="rounded-xl p-2.5 text-xs font-medium border flex items-start gap-1.5"
              style={{
                backgroundColor: 'var(--soft-success)',
                borderColor: 'var(--success)',
                color: 'var(--success)',
              }}
            >
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl text-sm font-bold disabled:opacity-50"
            style={{
              backgroundColor: 'var(--primary)',
              color: 'var(--primary-fg)',
            }}
          >
            {loading
              ? '処理中...'
              : mode === 'signin'
                ? 'ログインして同期開始'
                : mode === 'signup'
                  ? 'アカウントを作成'
                  : 'ログインリンクを送信'}
          </button>
        </form>
      </div>
    </div>
  )
}
