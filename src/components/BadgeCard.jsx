import { useState } from 'react'
import { tierFor, nextTier } from '../lib/badges'
import { useCountUp } from '../lib/useCountUp'

export default function BadgeCard({ badge, count, index }) {
  const { icon: Icon } = badge
  const shown = useCountUp(count)
  const tier = tierFor(count)
  const next = nextTier(count)
  const [burst, setBurst] = useState(0)

  return (
    <button
      type="button"
      className={`badge-card ${tier ? `t-${tier.key}` : 'locked'}`}
      style={{ '--c': badge.color, '--soft': badge.soft, '--i': index }}
      onClick={() => setBurst((b) => b + 1)}
      aria-label={`${badge.label}: ${count} ${count === 1 ? 'vez' : 'veces'}`}
    >
      <span className="badge-medal">
        <Icon size={30} />
        {burst > 0 && (
          <span key={burst} className="burst" aria-hidden="true">
            {Array.from({ length: 8 }, (_, k) => <i key={k} style={{ '--a': `${k * 45}deg` }} />)}
          </span>
        )}
      </span>
      <b className="badge-count">{shown}</b>
      <span className="badge-label">{badge.label}</span>
      <small className="badge-desc">{badge.desc}</small>
      <span className="badge-tier">{tier ? tier.label : 'Por ganar'}</span>
      {next && count > 0 && <small className="badge-next">{next.missing} más para {next.label}</small>}
    </button>
  )
}