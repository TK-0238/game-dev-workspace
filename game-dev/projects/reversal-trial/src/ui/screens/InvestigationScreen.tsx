import type { CaseDefinition, CaseSection, EvidenceDefinition } from '@core'

interface InvestigationScreenProps {
  caseDef?: CaseDefinition
  section?: CaseSection
  evidence: EvidenceDefinition[]
  discoveredEvidence: string[]
  onAdvance: () => void
  t: (key: string, fallback: string) => string
}

export const InvestigationScreen = ({
  caseDef,
  section,
  evidence,
  discoveredEvidence,
  onAdvance,
  t,
}: InvestigationScreenProps) => {
  const discovered = evidence.filter((item) => discoveredEvidence.includes(item.id))

  return (
    <div className="screen-container">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', letterSpacing: '0.08em' }}>{caseDef?.title ?? '事件調査'}</h1>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'rgba(202, 214, 255, 0.75)' }}>
            {section?.id ?? '調査フェーズ'}
          </p>
        </div>
        <button type="button" className="primary-button" onClick={onAdvance}>
          {t('ui.advance', '法廷へ進む')}
        </button>
      </header>

      <section>
        <h2 style={{ margin: '0 0 1rem', fontSize: '1.1rem' }}>{t('ui.visited-locations', '訪問済みの場所')}</h2>
        <div className="investigation-list">
          {(section?.locations ?? []).map((location) => (
            <div key={location} className="investigation-card">
              <span>{location}</span>
              <span style={{ fontSize: '0.8rem', color: 'rgba(200, 214, 255, 0.65)' }}>
                {t('ui.investigated', '調査完了')}
              </span>
            </div>
          ))}
          {!section?.locations?.length && <p>{t('ui.no-locations', 'このセクションには場所情報が設定されていません。')}</p>}
        </div>
      </section>

      <section>
        <h2 style={{ margin: '2rem 0 1rem', fontSize: '1.1rem' }}>{t('ui.acquired-evidence', '入手した証拠')}</h2>
        <div className="evidence-grid">
          {discovered.map((item) => (
            <div key={item.id} className="evidence-card" style={{ cursor: 'default' }}>
              <h4>{item.name}</h4>
              <p>{item.desc}</p>
            </div>
          ))}
          {!discovered.length && <p>{t('ui.no-evidence', 'まだ証拠は揃っていません。')}</p>}
        </div>
      </section>
    </div>
  )
}
