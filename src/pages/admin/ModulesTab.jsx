import { useCallback, useEffect, useState } from 'react'
import { Plus, MoveRight, Trash2, CheckCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { reorder, savePositions } from '../../lib/order'
import ModuleCard from '../../components/admin/ModuleCard'

// Parte una lista en tandas para no mandar direcciones demasiado largas al servidor
const CHUNK = 100
const inChunks = (list) =>
  Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK))

export default function ModulesTab() {
  const [groups, setGroups] = useState([])
  const [groupId, setGroupId] = useState('')
  const [modules, setModules] = useState(null)
  const [selected, setSelected] = useState(new Set())
  const [target, setTarget] = useState('')
  const [newName, setNewName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.from('groups').select('id, name').order('name').then(({ data }) => {
      setGroups(data || [])
      if (data?.length) setGroupId((current) => current || data[0].id)
    })
  }, [])

  const load = useCallback(async () => {
    if (!groupId) return
    const { data, error } = await supabase
      .from('modules')
      .select('id, name, pos, activities(id, name, pos)')
      .eq('group_id', groupId)
      .order('pos')
      .order('pos', { referencedTable: 'activities' })
    if (error) setError(error.message)
    else setModules(data)
  }, [groupId])

  useEffect(() => {
    setModules(null)
    setSelected(new Set())
    load()
  }, [load])

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const allActivities = (modules ?? []).flatMap((m) => m.activities)
  const allSelected = allActivities.length > 0 && allActivities.every((a) => selected.has(a.id))

  // Selecciona todas las actividades del grupo, o quita la selección si ya estaban todas
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(allActivities.map((a) => a.id)))
  }

  // Selecciona (o quita de la selección) todas las actividades de un tema
  function toggleModule(mod) {
    setSelected((prev) => {
      const next = new Set(prev)
      const every = mod.activities.every((a) => next.has(a.id))
      mod.activities.forEach((a) => (every ? next.delete(a.id) : next.add(a.id)))
      return next
    })
  }

  async function addModule(e) {
    e.preventDefault()
    const clean = newName.trim()
    if (!clean) return
    const pos = (modules ?? []).reduce((max, m) => Math.max(max, m.pos), 0) + 1
    const { error } = await supabase.from('modules').insert({ group_id: groupId, name: clean, pos })
    if (error) setError(error.message)
    else { setNewName(''); setError(''); load() }
  }

  async function moveModule(i, delta) {
    const err = await savePositions('modules', reorder(modules, i, delta))
    if (err) setError(err.message)
    else load()
  }

  // Mueve las actividades seleccionadas al final del tema elegido.
  // El avance de los estudiantes se conserva: está ligado a la actividad, no al tema.
  async function moveSelected() {
    if (!target || selected.size === 0) return
    const dest = modules.find((m) => m.id === target)
    const moving = modules.flatMap((m) => m.activities).filter((a) => selected.has(a.id))
    const start = dest.activities.reduce((max, a) => Math.max(max, a.pos), 0)
    const results = await Promise.all(
      moving.map((a, i) =>
        supabase.from('activities').update({ module_id: target, pos: start + i + 1 }).eq('id', a.id)
      )
    )
    const err = results.find((r) => r.error)?.error
    if (err) setError(err.message)
    else { setSelected(new Set()); setTarget(''); setError(''); load() }
  }

  // Muestra el error arriba y también en una ventana, porque la barra de selección
  // queda lejos del mensaje cuando hay muchas actividades.
  function fail(message) {
    setError(message)
    window.alert(message)
  }

  // Elimina las actividades seleccionadas (y su avance), pidiendo confirmación antes.
  // Trabaja por tandas para que funcione también con cientos de actividades.
  async function deleteSelected() {
    const ids = [...selected]
    if (ids.length === 0 || busy) return
    setBusy(true)
    try {
      let count = 0
      let countKnown = true
      for (const part of inChunks(ids)) {
        const r = await supabase
          .from('progress')
          .select('student_id', { count: 'exact', head: true })
          .in('activity_id', part)
        if (r.error) return fail('No se pudo revisar el avance: ' + r.error.message)
        if (typeof r.count === 'number') count += r.count
        else countKnown = false
      }

      const them = ids.length === 1 ? 'ella' : 'ellas'
      let effect
      if (!countKnown) effect = `También se borra el avance de los estudiantes en ${them}, y sus puntos bajan en consecuencia.`
      else if (count === 0) effect = `Ningún estudiante tiene avance marcado en ${them}.`
      else effect = `También se ${count === 1 ? 'borra 1 marca' : `borran ${count} marcas`} de avance de estudiantes en ${them}, y sus puntos bajan en consecuencia.`

      const ok = window.confirm(
        `¿Estás seguro de que quieres eliminar ${ids.length} ${ids.length === 1 ? 'actividad' : 'actividades'}?\n\n${effect} No se puede deshacer.`
      )
      if (!ok) return

      for (const part of inChunks(ids)) {
        // Primero el avance de los estudiantes y luego las actividades
        const p = await supabase.from('progress').delete().in('activity_id', part)
        if (p.error) { load(); return fail('No se pudo borrar el avance: ' + p.error.message) }
        const a = await supabase.from('activities').delete().in('id', part)
        if (a.error) { load(); return fail('No se pudieron borrar las actividades: ' + a.error.message) }
      }
      setSelected(new Set()); setTarget(''); setError('')
      load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="inline-form">
        <label className="inline-label">
          Grupo
          <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        {allActivities.length > 0 && (
          <button type="button" className="btn-link" onClick={toggleAll}>
            <CheckCheck size={15} />{allSelected ? 'Quitar selección' : 'Seleccionar todas'}
          </button>
        )}
      </div>
      <p className="sub">
        El tema actual es el primero que todavía tiene actividades pendientes.
      </p>

      <form onSubmit={addModule} className="inline-form">
        <input placeholder="Nombre del nuevo tema" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <button type="submit"><Plus size={15} />Agregar tema</button>
      </form>
      {error && <p className="error">{error}</p>}

      {selected.size > 0 && (
        <div className="move-bar">
          <span>{selected.size} seleccionadas</span>
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Mover a…</option>
            {modules.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <button onClick={moveSelected} disabled={!target}><MoveRight size={15} />Mover</button>
          <button className="btn-link danger" onClick={deleteSelected} disabled={busy}>
            <Trash2 size={15} />{busy ? 'Eliminando…' : 'Eliminar'}
          </button>
          <button className="btn-link" onClick={() => setSelected(new Set())}>Quitar selección</button>
        </div>
      )}

      {!modules ? (
        <p className="msg">Cargando…</p>
      ) : modules.length === 0 ? (
        <p className="msg">Este grupo todavía no tiene temas.</p>
      ) : (
        modules.map((m, i) => (
          <ModuleCard
            key={m.id}
            mod={m}
            index={i}
            count={modules.length}
            selected={selected}
            onToggle={toggle}
            onToggleAll={toggleModule}
            onMove={moveModule}
            onChange={load}
          />
        ))
      )}
    </>
  )
}