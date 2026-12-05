import { Flame, Check, Trophy } from 'lucide-react'
import { formatDate, shortDate } from '../lib/format'

export default function AttendanceCalendar({ attendance }) {
  if (!attendance?.first_date) {
    return <p className="sub">Su calendario aparece cuando se registre su primera asistencia.</p>
  }

  const { classes, streak, best_streak, attended, first_date, paused_on } = attendance
  const streakFrom = classes.length - streak // las últimas `streak` clases forman la racha

  return (
    <div className="card padded attendance">
      <div className="streak-head">
        <div className={`streak-flame${streak > 0 ? ' lit' : ''}`}>
          <Flame size={34} />
        </div>
        <div>
          <b className="streak-number">{streak}</b>
          <span className="streak-text"> {streak === 1 ? 'clase seguida' : 'clases seguidas'}</span>
          <small className="streak-sub">
            {streak > 0 ? '¡Sigue así!' : 'La racha empieza en su próxima clase'}
          </small>
        </div>
        <div className="streak-facts">
          <span><Trophy size={14} />Mejor racha: <b>{best_streak}</b></span>
          <span><Check size={14} />Asistió a <b>{attended}</b> de <b>{classes.length}</b> clases</span>
        </div>
      </div>

      <ol className="cal">
        {classes.map((c, i) => (
          <li
            key={c.date}
            className={`cal-cell ${c.attended ? 'yes' : 'no'}${c.attended && i >= streakFrom ? ' streak' : ''}`}
            style={{ '--i': Math.min(i, 30) }}
            title={`${formatDate(c.date)}: ${c.attended ? 'asistió' : 'faltó'}`}
          >
            <span className="cal-box">{c.attended ? <Check size={16} /> : null}</span>
            <small>{shortDate(c.date)}</small>
          </li>
        ))}
      </ol>

      <p className="cal-range">
        <span>Primera clase: <b>{formatDate(first_date)}</b></span>
        <span className="cal-arrow">→</span>
        {paused_on
          ? <span>En pausa desde: <b>{formatDate(paused_on)}</b></span>
          : <span><b>Actualidad</b></span>}
      </p>
    </div>
  )
}