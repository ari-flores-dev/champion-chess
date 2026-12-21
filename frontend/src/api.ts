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
