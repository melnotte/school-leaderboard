import { useCallback, useEffect, useState } from 'react'
import { CheckCheck, Minus, Plus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useGroups } from '../../lib/useGroups'
import { BADGES } from '../../lib/badges'
import { formatDate } from '../../lib/format'
import Avatar from '../../components/Avatar'

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Cancun' })
const key = (studentId, type) => `${studentId}:${type}`

export default function BadgesTab() {
  const { groups, groupId, setGroupId } = useGroups()
  const [date, setDate] = useState(today())
  const [students, setStudents] = useState(null)
  const [marks, setMarks] = useState({}) // "studentId:type" -> cantidad
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!groupId || !date) return
    const st = await supabase
      .from('students').select('id, name, paused_on').eq('group_id', groupId).order('name')
    if (st.error) return setError(st.error.message)

    const map = {}
    const ids = st.data.map((s) => s.id)
    if (ids.length) {
      const bd = await supabase
        .from('badges').select('student_id, type, qty').eq('badge_date', date).in('student_id', ids)
      if (bd.error) return setError(bd.error.message)
      bd.data.forEach((b) => { map[key(b.student_id, b.type)] = b.qty })
    }
    setError('')
    setStudents(st.data)
    setMarks(map)
  }, [groupId, date])

  useEffect(() => { load() }, [load])

  // Al cambiar de grupo o fecha se vacía la tabla para no mostrar datos viejos
  const changeGroup = (id) => { setStudents(null); setGroupId(id) }
  const changeDate = (d) => { setStudents(null); setDate(d) }

  // Guarda la cantidad (0 = quitar la insignia). Se muestra al instante y se corrige si falla.
  async function setQty(studentId, type, qty) {
    const k = key(studentId, type)
    setMarks((prev) => {
      const next = { ...prev }
      if (qty > 0) next[k] = qty
      else delete next[k]
      return next
    })
    const { error } = qty > 0
      ? await supabase.from('badges').upsert(
          { student_id: studentId, badge_date: date, type, qty },
          { onConflict: 'student_id,badge_date,type' })
      : await supabase.from('badges').delete()
          .eq('student_id', studentId).eq('badge_date', date).eq('type', type)
    if (error) {
      setError('No se pudo guardar: ' + error.message)
      load()
    }
  }

  async function allPresent() {
    const missing = students.filter((s) => !marks[key(s.id, 'attendance')])
    if (!missing.length) return
    const { error } = await supabase.from('badges').insert(
      missing.map((s) => ({ student_id: s.id, badge_date: date, type: 'attendance', qty: 1 })))
    if (error) return setError('No se pudo guardar: ' + error.message)
    setMarks((prev) => {
      const next = { ...prev }
      missing.forEach((s) => { next[key(s.id, 'attendance')] = 1 })
      return next
    })
  }

  const present = students?.filter((s) => marks[key(s.id, 'attendance')]).length ?? 0

  return (
    <>
      <div className="inline-form">
        <label className="inline-label">
          Grupo
          <select value={groupId} onChange={(e) => changeGroup(e.target.value)}>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        <label className="inline-label">
          Fecha de la clase
          <input type="date" value={date} onChange={(e) => changeDate(e.target.value)} />
        </label>
        <button type="button" onClick={allPresent} disabled={!students?.length}>
          <CheckCheck size={15} />Todos presentes
        </button>
      </div>
      <p className="sub">
        Un clic marca o quita la insignia. Ayuda se puede sumar varias veces. Una clase cuenta para la racha
        cuando marcas asistencia a al menos una persona ese día.
        {students && ` ${formatDate(date)}: ${present} de ${students.length} presentes.`}
      </p>
      {error && <p className="error">{error}</p>}

      {!students ? (
        <p className="msg">Cargando…</p>
      ) : students.length === 0 ? (
        <p className="msg">Este grupo no tiene estudiantes.</p>
      ) : (
        <div className="card">
          <table className="matrix">
            <thead>
              <tr>
                <th className="sticky">Estudiante</th>
                {BADGES.map((b) => (
                  <th key={b.key} className="center">
                    <span className="badge-th" style={{ color: b.color }}><b.icon size={16} />{b.label}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="sticky">
                    <div className="student-cell">
                      <Avatar name={s.name} />
                      <div>
                        <span className="name-text">{s.name}</span>
                        {s.paused_on && <small>En pausa desde {formatDate(s.paused_on)}</small>}
                      </div>
                    </div>
                  </td>
                  {BADGES.map((b) => {
                    const qty = marks[key(s.id, b.key)] || 0
                    return (
                      <td key={b.key} className="center">
                        {b.key === 'help' ? (
                          <span className="stepper">
                            <button type="button" className="btn-link" disabled={qty === 0}
                              onClick={() => setQty(s.id, 'help', qty - 1)}
                              aria-label={`Quitar una ayuda a ${s.name}`}><Minus size={14} /></button>
                            <b style={{ color: qty ? b.color : undefined }}>{qty}</b>
                            <button type="button" className="btn-link"
                              onClick={() => setQty(s.id, 'help', qty + 1)}
                              aria-label={`Sumar una ayuda a ${s.name}`}><Plus size={14} /></button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            className={`cell${qty ? ' on' : ''}`}
                            style={qty ? { background: b.color, borderColor: b.color } : undefined}
                            onClick={() => setQty(s.id, b.key, qty ? 0 : 1)}
                            aria-pressed={!!qty}
                            aria-label={`${s.name}: ${b.label}`}
                          >
                            {qty ? <b.icon size={15} /> : null}
                          </button>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}