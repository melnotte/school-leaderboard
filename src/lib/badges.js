import { CalendarCheck, MessageCircle, Focus, HandHeart, Bug } from 'lucide-react'

// Insignias de habilidades blandas. `key` es el valor guardado en badges.type
export const BADGES = [
  { key: 'attendance', label: 'Asistencia', desc: 'Clases a las que vino', icon: CalendarCheck, color: '#16a34a', soft: '#dcfce7' },
  { key: 'participation', label: 'Participación', desc: 'Veces que participó en clase', icon: MessageCircle, color: '#2563eb', soft: '#dbeafe' },
  { key: 'focus', label: 'Concentración', desc: 'Veces que trabajó sin distracciones', icon: Focus, color: '#7c3aed', soft: '#ede9fe' },
  { key: 'help', label: 'Ayuda', desc: 'Veces que ayudó a otros', icon: HandHeart, color: '#db2777', soft: '#fce7f3' },
  { key: 'bugs', label: 'Resolver bugs', desc: 'Bugs que encontró y resolvió', icon: Bug, color: '#ea580c', soft: '#ffedd5' },
]

// Niveles según cuántas veces la ha ganado
const TIERS = [
  { key: 'gold', label: 'Oro', min: 10 },
  { key: 'silver', label: 'Plata', min: 5 },
  { key: 'bronze', label: 'Bronce', min: 1 },
]

export function tierFor(count) {
  return TIERS.find((t) => count >= t.min) ?? null
}

// Siguiente nivel por alcanzar, o null si ya es oro
export function nextTier(count) {
  const higher = [...TIERS].reverse().find((t) => t.min > count)
  return higher ? { ...higher, missing: higher.min - count } : null
}