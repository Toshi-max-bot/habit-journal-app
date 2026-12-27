# HabitFlow — 音声入力＆自動集計ハビットトラッカー（案A 決定版）

日々のジャーナリングとハビットトラッキング（読書・運動・ITスキル・言語・資格勉強・睡眠時間・メンタル・体調・今日の感想の全9項目）を、**声で話すだけ**で手軽に記録し、**棒グラフ・積み上げ棒・コンボグラフ・折れ線グラフ**で振り返れるモダンなWebアプリです。

## 主な機能
- **🎙️ 声で全9項目を一括入力（Web Speech API）**: 「今日は7時間半寝て体調8点、メンタル9点、資格勉強60分、IT45分やった」のように話すだけで自動パース＆反映。
- **📊 4モード日次推移グラフ**:
  - **棒＋心身コンボ**: 5習慣の積み上げ棒（左軸）＋睡眠・メンタル・体調（右軸）
  - **積み上げ棒グラフ**: 1日の合計ボリュームと日次目標ライン
  - **項目別棒グラフ**: 各習慣の日次比較
  - **2軸折れ線グラフ**: 全項目の変化トレンド
  - `7日間 / 14日間 / 30日間` 切替・項目ON/OFF・クリックで「その日の感想」連動表示
- **🏆 週間目標・横棒グラフ＆心身ミニ棒グラフ**: 項目別の週間達成率バー、睡眠・メンタル・体調の7日間スパークバー、睡眠×学習の自動相関インサイト。
- **☁️ Supabase クラウド同期 + RLS保護**: ログインなしでもローカル体験でき、Supabase Auth でログインすると全データが Postgres（Row Level Security有効）へ自動保存されます。

## 技術スタック
- **Frontend / SSR**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4
- **Database / Auth**: Supabase (`@supabase/ssr` Cookieベース認証 + Postgres + RLS)
- **Hosting / CI/CD**: GitHub + Vercel

## ローカル開発
```bash
cp .env.example .env.local
# NEXT_PUBLIC_SUPABASE_URL と NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY を設定
npm install
npm run dev
```
