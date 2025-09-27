import type { EvidenceDefinition } from '@core'
import { useMemo } from 'react'

interface EvidenceSelectorProps {
  evidence: EvidenceDefinition[]
  discoveredIds: string[]
  selectedId?: string
  onSelect: (id: string) => void
  onConfirm: () => void
  onCancel: () => void
}

export const EvidenceSelector = ({
  evidence,
  discoveredIds,
  selectedId,
  onSelect,
  onConfirm,
  onCancel,
}: EvidenceSelectorProps) => {
  const discovered = useMemo(
    () => evidence.filter((item) => discoveredIds.includes(item.id)),
    [evidence, discoveredIds],
  )

  return (
    <div className="evidence-panel" role="dialog" aria-modal="true">
      <div className="evidence-grid">
        {discovered.map((item) => {
          const isSelected = item.id === selectedId
          return (
            <button
              type="button"
              key={item.id}
              className={`evidence-card ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelect(item.id)}
            >
              <h4>{item.name}</h4>
              <p>{item.desc}</p>
            </button>
          )
        })}
        {!discovered.length && <p>証拠が登録されていません。</p>}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
        <button type="button" className="secondary-button" onClick={onCancel}>
          閉じる
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={onConfirm}
          disabled={!selectedId}
        >
          この証拠を提示
        </button>
      </div>
    </div>
  )
}

