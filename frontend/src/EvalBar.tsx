// Same curve the backend uses to classify moves, so the bar and the labels agree.
const winPercent = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)

function evalLabel(cp: number, mate: number | null) {
  if (mate !== null) return mate === 0 ? (cp > 0 ? '1-0' : '0-1') : `M${Math.abs(mate)}`
  return `${cp > 0 ? '+' : ''}${(cp / 100).toFixed(1)}`
}

export default function EvalBar({ cp, mate, flipped }: { cp: number; mate: number | null; flipped: boolean }) {
  const white = mate !== null ? (cp > 0 ? 100 : 0) : winPercent(cp)
  return (
    <div
      className={`eval-bar${flipped ? ' flipped' : ''}`}
      role="meter"
      aria-label="Evaluation"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white)}
      aria-valuetext={evalLabel(cp, mate)}
    >
      <div className="eval-white" style={{ height: `${white}%` }} />
      <span className={`eval-label ${cp >= 0 ? 'on-white' : 'on-black'}`}>{evalLabel(cp, mate)}</span>
    </div>
  )
}
