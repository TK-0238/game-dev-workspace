import type { SaveSnapshot } from '@core'

interface SavedProgressSummary {
  caseTitle: string
  sectionLabel: string
  timestamp: string
  snapshot: SaveSnapshot
}

interface TitleScreenProps {
  onStart: () => void
  onContinue?: () => void
  onClearSave?: () => void
  savedProgress?: SavedProgressSummary | null
  t: (key: string, fallback: string) => string
  languages: string[]
  currentLanguage?: string
  onChangeLanguage?: (language: string) => void
  errorMessage?: string
}

export const TitleScreen = ({
  onStart,
  onContinue,
  onClearSave,
  savedProgress,
  t,
  languages,
  currentLanguage,
  onChangeLanguage,
  errorMessage,
}: TitleScreenProps) => (
  <div className="overlay-fullscreen">
    <div className="card-panel" style={{ maxWidth: '540px', gap: '1.5rem' }}>
      <h1 style={{ margin: 0, fontSize: '2rem', letterSpacing: '0.1em' }}>逆光の弁証</h1>
      <p style={{ margin: 0, fontSize: '1rem', color: 'rgba(210, 224, 255, 0.85)', lineHeight: 1.6 }}>
        調査で集めた証拠を武器に、証言の矛盾を突いて真実へ導こう。
        独自の演出で描く法廷推理アドベンチャーのプロトタイプです。
      </p>

      {errorMessage && (
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'rgba(255, 138, 164, 0.85)' }}>{errorMessage}</p>
      )}

      {savedProgress && onContinue && (
        <div
          style={{
            padding: '1rem 1.25rem',
            borderRadius: '1rem',
            background: 'rgba(12, 24, 46, 0.85)',
            border: '1px solid rgba(120, 160, 220, 0.35)',
            textAlign: 'left',
            display: 'grid',
            gap: '0.5rem',
          }}
        >
          <div style={{ fontSize: '0.95rem', fontWeight: 600, letterSpacing: '0.05em' }}>
            {t('ui.saved-progress', '保存された進行状況')}
          </div>
          <div style={{ fontSize: '0.9rem', color: 'rgba(210, 224, 255, 0.8)' }}>
            {savedProgress.caseTitle} / {savedProgress.sectionLabel}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'rgba(210, 224, 255, 0.65)' }}>
            {new Date(savedProgress.timestamp).toLocaleString()}
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="button" className="primary-button" onClick={onContinue}>
              {t('ui.continue', '続きから再開')}
            </button>
            {onClearSave && (
              <button type="button" className="secondary-button" onClick={onClearSave}>
                {t('ui.clear-save', 'セーブを削除')}
              </button>
            )}
          </div>
        </div>
      )}

      <button type="button" className="primary-button" onClick={onStart}>
        {t('ui.start', '新しく始める')}
      </button>

      {languages.length > 1 && onChangeLanguage && (
        <div style={{ display: 'grid', gap: '0.4rem', textAlign: 'left' }}>
          <label htmlFor="language-select" style={{ fontSize: '0.85rem', letterSpacing: '0.05em' }}>
            {t('ui.language', '表示言語')}
          </label>
          <select
            id="language-select"
            value={currentLanguage ?? languages[0]}
            onChange={(event) => onChangeLanguage(event.target.value)}
            style={{
              padding: '0.5rem 0.75rem',
              borderRadius: '0.75rem',
              border: '1px solid rgba(130, 160, 210, 0.4)',
              background: 'rgba(7, 12, 24, 0.95)',
              color: 'inherit',
            }}
          >
            {languages.map((lang) => (
              <option key={lang} value={lang}>
                {lang.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  </div>
)
