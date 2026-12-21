import { useEffect, useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { analyzeGame, fetchGames, type Analysis, type Classification, type GameSummary } from './api'
import EvalBar from './EvalBar'

const LABELS: Record<Classification, string> = {
  best: 'Best',
  good: 'Good',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  blunder: 'Blunder',
}
const PLURALS = { inaccuracy: 'Inaccuracies', mistake: 'Mistakes', blunder: 'Blunders' } as const
const SYMBOLS: Partial<Record<Classification, string>> = { inaccuracy: '?!', mistake: '?', blunder: '??' }

export default function App() {
  const [pgn, setPgn] = useState('')
  const [site, setSite] = useState<'lichess' | 'chesscom'>('lichess')
  const [username, setUsername] = useState('')
  const [games, setGames] = useState<GameSummary[]>([])
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [ply, setPly] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run<T>(label: string, task: () => Promise<T>) {
    setBusy(label)
    setError(null)
    try {
      return await task()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
    }
  }

  async function analyze(text: string) {
    const result = await run('Analyzing with Stockfish…', () => analyzeGame(text))
    if (result) {
      setAnalysis(result)
      setPly(0)
    }
  }

  async function loadGames(e: React.FormEvent) {
    e.preventDefault()
    const list = await run('Fetching games…', () => fetchGames(site, username.trim()))
    if (list) setGames(list)
  }

  const total = analysis?.moves.length ?? 0
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      if (e.key === 'ArrowRight') setPly((p) => Math.min(total, p + 1))
      if (e.key === 'Home') setPly(0)
      if (e.key === 'End') setPly(total)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [total])

  const current = analysis && ply > 0 ? analysis.moves[ply - 1] : null
  const next = analysis && ply < total ? analysis.moves[ply] : null
  const fen = current?.fen ?? analysis?.start_fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  const cp = current?.cp ?? analysis?.start_cp ?? 0
  const mate = current ? current.mate : (analysis?.start_mate ?? null)
  // Show the engine's best move from the position on the board.
  const arrows =
    next?.best_uci ? [{ startSquare: next.best_uci.slice(0, 2), endSquare: next.best_uci.slice(2, 4), color: 'rgba(40,160,80,0.8)' }] : []
  const lastMove = current
    ? { [current.uci.slice(0, 2)]: { background: 'rgba(255,214,0,0.4)' }, [current.uci.slice(2, 4)]: { background: 'rgba(255,214,0,0.4)' } }
    : {}

  const counts = (color: 0 | 1) =>
    (['inaccuracy', 'mistake', 'blunder'] as const).map((c) => ({
      c,
      n: analysis?.moves.filter((m, i) => i % 2 === color && m.classification === c).length ?? 0,
    }))

  return (
    <div className="app">
      <header>
        <h1>Champion Chess</h1>
        <span className="subtitle">Game analysis</span>
      </header>

      <main>
        <section className="panel import">
          <h2>Import a game</h2>
          <form onSubmit={loadGames}>
            <label>
              Site
              <select value={site} onChange={(e) => setSite(e.target.value as 'lichess' | 'chesscom')}>
                <option value="lichess">Lichess</option>
                <option value="chesscom">Chess.com</option>
              </select>
            </label>
            <label>
              Username
              <input value={username} onChange={(e) => setUsername(e.target.value)} required />
            </label>
            <button disabled={!!busy}>Find games</button>
          </form>
          {games.length > 0 && (
            <ul className="game-list">
              {games.map((g) => (
                <li key={g.id}>
                  <button disabled={!!busy} onClick={() => analyze(g.pgn)}>
                    <span>
                      {g.white} vs {g.black}
                    </span>
                    <small>
                      {g.time_control} · {g.result === 'draw' ? 'Draw' : `${g.result} won`}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="pgn">
            Or paste a PGN
            <textarea value={pgn} onChange={(e) => setPgn(e.target.value)} rows={6} placeholder="1. e4 e5 2. Nf3 …" />
          </label>
          <button disabled={!!busy || !pgn.trim()} onClick={() => analyze(pgn)}>
            Analyze PGN
          </button>
          {busy && <p className="status" role="status">{busy}</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </section>

        <section className="board-area">
          {analysis && (
            <p className="players">
              {analysis.headers.White ?? 'White'} vs {analysis.headers.Black ?? 'Black'} · {analysis.headers.Result ?? ''}
            </p>
          )}
          <div className="board-row">
            <EvalBar cp={cp} mate={mate} flipped={flipped} />
            <div className="board">
              <Chessboard
                options={{
                  position: fen,
                  allowDragging: false,
                  arrows,
                  squareStyles: lastMove,
                  boardOrientation: flipped ? 'black' : 'white',
                }}
              />
            </div>
          </div>
          <div className="controls">
            <button onClick={() => setPly(0)} disabled={ply === 0} aria-label="First move">⏮</button>
            <button onClick={() => setPly(ply - 1)} disabled={ply === 0} aria-label="Previous move">◀</button>
            <button onClick={() => setPly(ply + 1)} disabled={ply >= total} aria-label="Next move">▶</button>
            <button onClick={() => setPly(total)} disabled={ply >= total} aria-label="Last move">⏭</button>
            <button onClick={() => setFlipped(!flipped)}>Flip</button>
          </div>
          {current && (
            <p className={`verdict ${current.classification}`}>
              <strong>{current.san}</strong>{' '}
              {current.classification === 'best'
                ? 'is the best move.'
                : `is ${current.classification === 'inaccuracy' ? 'an' : 'a'} ${current.classification}.`}
              {current.classification !== 'best' && current.best_san && <> Best was <strong>{current.best_san}</strong>.</>}
            </p>
          )}
        </section>

        <section className="panel moves">
          <h2>Moves</h2>
          {analysis ? (
            <>
              <table className="summary">
                <thead>
                  <tr>
                    <th />
                    <th>White</th>
                    <th>Black</th>
                  </tr>
                </thead>
                <tbody>
                  {counts(0).map(({ c, n }, i) => (
                    <tr key={c} className={c}>
                      <td>{PLURALS[c]}</td>
                      <td>{n}</td>
                      <td>{counts(1)[i].n}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ol className="move-list">
                {analysis.moves.map((m, i) =>
                  i % 2 === 0 ? (
                    <li key={m.ply}>
                      {[m, analysis.moves[i + 1]].filter(Boolean).map((mv) => (
                        <button
                          key={mv.ply}
                          className={`move ${mv.classification}${mv.ply === ply ? ' active' : ''}`}
                          onClick={() => setPly(mv.ply)}
                          title={LABELS[mv.classification]}
                        >
                          {mv.san}
                          {SYMBOLS[mv.classification] ?? ''}
                        </button>
                      ))}
                    </li>
                  ) : null,
                )}
              </ol>
            </>
          ) : (
            <p className="empty">Import or paste a game to see the analysis.</p>
          )}
        </section>
      </main>
    </div>
  )
}
