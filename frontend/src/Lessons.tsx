import { useEffect, useRef, useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { checkMove, fetchCurriculum, type CheckResult, type Curriculum, type Lesson } from './api'

// shortcut: progress lives in this browser's localStorage; move it to the backend once there are accounts.
const PROGRESS_KEY = 'champion-chess-progress'
const UNLOCK_KEY = 'champion-chess-unlock-all'
const key = (lessonId: string, i: number) => `${lessonId}:${i}`

function useProgress() {
  const [done, setDone] = useState<Set<string>>(() => new Set(JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? '[]')))
  const mark = (k: string) =>
    setDone((prev) => {
      const next = new Set(prev).add(k)
      localStorage.setItem(PROGRESS_KEY, JSON.stringify([...next]))
      return next
    })
  return { done, mark }
}

const lessonDone = (l: Lesson, done: Set<string>) => l.exercises.every((_, i) => done.has(key(l.id, i)))

export default function Lessons() {
  const [curriculum, setCurriculum] = useState<Curriculum | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lessonId, setLessonId] = useState<string | null>(null)
  const [unlockAll, setUnlockAll] = useState(() => localStorage.getItem(UNLOCK_KEY) === '1')
  const { done, mark } = useProgress()

  useEffect(() => {
    fetchCurriculum().then(setCurriculum, (e) => setError(e.message))
  }, [])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!curriculum) return <p className="status">Loading lessons…</p>

  // A rank opens once every lesson in the rank before it is finished, as an apprentice earns each step.
  const unlocked = curriculum.ranks.map((_, i) => unlockAll || curriculum.ranks.slice(0, i).every((r) => r.lessons.every((l) => lessonDone(l, done))))
  const allLessons = curriculum.ranks.flatMap((r) => r.lessons)
  const lesson = allLessons.find((l) => l.id === lessonId) ?? null
  const nextLesson = lesson ? allLessons[allLessons.indexOf(lesson) + 1] : undefined

  return (
    <main className="lessons">
      <aside className="panel path">
        <h2>Your path</h2>
        {curriculum.ranks.map((rank, ri) => (
          <section key={rank.id} className={unlocked[ri] ? 'rank' : 'rank locked'}>
            <h3>
              {rank.title} <small>{rank.elo}</small>
            </h3>
            <ul>
              {rank.lessons.map((l) => (
                <li key={l.id}>
                  <button disabled={!unlocked[ri]} className={l.id === lessonId ? 'active' : ''} onClick={() => setLessonId(l.id)}>
                    <span aria-hidden="true">{lessonDone(l, done) ? '✓' : unlocked[ri] ? '○' : '🔒'}</span> {l.title}
                    {lessonDone(l, done) && <span className="sr-only"> (completed)</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <label className="unlock">
          <input
            type="checkbox"
            checked={unlockAll}
            onChange={(e) => {
              setUnlockAll(e.target.checked)
              localStorage.setItem(UNLOCK_KEY, e.target.checked ? '1' : '0')
            }}
          />
          I'm already rated higher; open every rank
        </label>
      </aside>

      <section className="lesson-body">
        {lesson ? (
          <LessonView
            key={lesson.id}
            lesson={lesson}
            rankIntro={curriculum.ranks.find((r) => r.lessons.includes(lesson))!}
            done={done}
            onSolved={(i) => mark(key(lesson.id, i))}
            onNext={nextLesson ? () => setLessonId(nextLesson.id) : undefined}
          />
        ) : (
          <div className="mentor">
            <p className="mentor-name">Your mentor</p>
            <p>{curriculum.mentor_welcome}</p>
            <button onClick={() => setLessonId(allLessons.find((l) => !lessonDone(l, done))?.id ?? allLessons[0].id)}>
              {done.size ? 'Continue my training' : 'Begin'}
            </button>
          </div>
        )}
      </section>
    </main>
  )
}

function LessonView({
  lesson,
  rankIntro,
  done,
  onSolved,
  onNext,
}: {
  lesson: Lesson
  rankIntro: Curriculum['ranks'][number]
  done: Set<string>
  onSolved: (i: number) => void
  onNext?: () => void
}) {
  const [index, setIndex] = useState(0)
  const [fen, setFen] = useState(lesson.exercises[0].fen)
  const [feedback, setFeedback] = useState<CheckResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const replyTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(replyTimer.current), [])
  const exercise = lesson.exercises[index]
  const solved = feedback?.result === 'correct' || feedback?.result === 'alternative'
  const sideToMove = exercise.fen.split(' ')[1] === 'w' ? 'white' : 'black'
  const isFirstLesson = rankIntro.lessons[0].id === lesson.id

  function loadExercise(i: number) {
    clearTimeout(replyTimer.current)
    setIndex(i)
    setFen(lesson.exercises[i].fen)
    setFeedback(null)
    setSelected(null)
  }

  async function tryMove(from: string, to: string, pieceType: string) {
    if (busy || solved || from === to) return
    const promotes = pieceType[1] === 'P' && (to[1] === '8' || to[1] === '1')
    setBusy(true)
    setSelected(null)
    try {
      const result = await checkMove(lesson.id, index, `${from}${to}${promotes ? 'q' : ''}`)
      if (result.result === 'illegal') return
      setFeedback(result)
      if (result.fen) setFen(result.fen)
      if (result.result === 'correct' || result.result === 'alternative') onSolved(index)
      if (result.result === 'wrong' && result.reply_fen) replyTimer.current = setTimeout(() => setFen(result.reply_fen!), 700)
    } catch (e) {
      setFeedback({ result: 'illegal', message: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  const ownPiece = (p?: { pieceType: string }) => !!p && p.pieceType[0] === sideToMove[0]
  const lessonComplete = lesson.exercises.every((_, i) => done.has(`${lesson.id}:${i}`))

  return (
    <article className="lesson">
      <h2>{lesson.title}</h2>
      <div className="mentor">
        <p className="mentor-name">Your mentor</p>
        {isFirstLesson && <p className="rank-intro">{rankIntro.intro}</p>}
        {lesson.teaching.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>

      <div className="exercise">
        <div className="board">
          <Chessboard
            options={{
              id: `lesson-${lesson.id}`,
              position: fen,
              boardOrientation: sideToMove,
              allowDragging: !busy && !solved && feedback?.result !== 'wrong',
              canDragPiece: ({ piece }) => ownPiece(piece),
              onPieceDrop: ({ piece, sourceSquare, targetSquare }) => {
                if (targetSquare) tryMove(sourceSquare, targetSquare, piece.pieceType)
                return false // the board updates from the server's answer
              },
              onSquareClick: ({ piece, square }) => {
                if (solved || feedback?.result === 'wrong') return
                if (ownPiece(piece ?? undefined)) setSelected(square)
                else if (selected) {
                  const p = fen.split(' ')[0]
                  tryMove(selected, square, pieceAt(p, selected))
                }
              },
              squareStyles: selected ? { [selected]: { background: 'rgba(106,168,79,0.55)' } } : {},
            }}
          />
        </div>
        <div className="exercise-side">
          <p className="exercise-count">
            Exercise {index + 1} of {lesson.exercises.length}
          </p>
          <p className="prompt">{exercise.prompt}</p>
          {busy && <p className="status" role="status">Your mentor is looking…</p>}
          {feedback && (
            <p className={`feedback ${feedback.result}`} role="status">
              {feedback.message}
            </p>
          )}
          <div className="exercise-actions">
            {feedback?.result === 'wrong' && <button onClick={() => loadExercise(index)}>Try again</button>}
            {solved && index + 1 < lesson.exercises.length && <button onClick={() => loadExercise(index + 1)}>Next exercise</button>}
            {solved && index + 1 === lesson.exercises.length && lessonComplete && onNext && (
              <button onClick={onNext}>Next lesson</button>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

// Piece code like "wP" on a square, read from the FEN's board field.
function pieceAt(board: string, square: string): string {
  const rank = 8 - Number(square[1])
  const file = square.charCodeAt(0) - 97
  let col = 0
  for (const ch of board.split('/')[rank]) {
    if (/\d/.test(ch)) col += Number(ch)
    else if (col++ === file) return (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase()
  }
  return ''
}
