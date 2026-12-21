export type Classification = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

export interface AnalyzedMove {
  ply: number
  san: string
  uci: string
  best_san: string | null
  best_uci: string | null
  classification: Classification
  fen: string
  cp: number
  mate: number | null
}

export interface Analysis {
  headers: Record<string, string>
  start_fen: string
  start_cp: number
  start_mate: number | null
  moves: AnalyzedMove[]
}

export interface GameSummary {
  id: string
  white: string
  black: string
  result: string
  time_control: string | null
  pgn: string
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.detail ?? `Request failed (${res.status})`)
  }
  return res.json()
}

export const analyzeGame = (pgn: string, depth = 14) =>
  request<Analysis>('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pgn, depth }),
  })

export const fetchGames = (site: 'lichess' | 'chesscom', username: string) =>
  request<GameSummary[]>(`/api/games/${site}/${encodeURIComponent(username)}`)

export interface Exercise {
  fen: string
  prompt: string
}

export interface Lesson {
  id: string
  title: string
  teaching: string[]
  exercises: Exercise[]
}

export interface Rank {
  id: string
  title: string
  elo: string
  intro: string
  lessons: Lesson[]
}

export interface Curriculum {
  mentor_welcome: string
  ranks: Rank[]
}

export interface CheckResult {
  result: 'correct' | 'alternative' | 'wrong' | 'illegal'
  message: string
  san?: string
  fen?: string
  reply_fen?: string | null
}

export const fetchCurriculum = () => request<Curriculum>('/api/lessons')

export const checkMove = (lessonId: string, index: number, move: string) =>
  request<CheckResult>(`/api/lessons/${lessonId}/exercises/${index}/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ move }),
  })
