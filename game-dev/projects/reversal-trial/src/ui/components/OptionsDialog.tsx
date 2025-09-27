import { useMemo } from 'react'
import type { PlayerPreferences } from '@game'

interface OptionsDialogProps {
  isOpen: boolean
  onClose: () => void
  t: (key: string, fallback: string) => string
  preferences: PlayerPreferences
  onPreferencesChange: (updates: Partial<PlayerPreferences>) => void
  languages: string[]
  currentLanguage?: string
  onChangeLanguage?: (language: string) => void
  onManualSave: () => boolean
  onManualLoad?: () => boolean
  onClearSave?: () => void
  hasSave: boolean
  persistenceAction: 'manualSave' | 'load' | 'clear' | null
  persistenceMessage?: string
  maxPenalty: number
  onSetMaxPenalty: (value: number) => void
}

const textSpeedLabels: Record<PlayerPreferences['textSpeed'], string> = {
  normal: 'standard',
  fast: 'fast',
}

const textScaleLabels: Record<PlayerPreferences['textScale'], string> = {
  normal: 'standard',
  large: 'large',
}

export const OptionsDialog = ({
  isOpen,
  onClose,
  t,
  preferences,
  onPreferencesChange,
  languages,
  currentLanguage,
  onChangeLanguage,
  onManualSave,
  onManualLoad,
  onClearSave,
  hasSave,
  persistenceAction,
  persistenceMessage,
  maxPenalty,
  onSetMaxPenalty,
}: OptionsDialogProps) => {
  const persistenceFeedback = useMemo(() => {
    if (persistenceMessage) return persistenceMessage
    if (persistenceAction === 'manualSave') {
      return t('ui.options.save-success', '進行状況を保存しました。')
    }
    if (persistenceAction === 'load') {
      return t('ui.options.load-success', '保存データを読み込みました。')
    }
    if (persistenceAction === 'clear') {
      return t('ui.options.clear-success', '保存データを削除しました。')
    }
    return null
  }, [persistenceAction, persistenceMessage, t])

  if (!isOpen) return null

  return (
    <div className="overlay-fullscreen" role="dialog" aria-modal="true">
      <div className="card-panel" style={{ textAlign: 'left', gap: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, letterSpacing: '0.08em' }}>{t('ui.option', '設定')}</h2>
          <button type="button" className="secondary-button" onClick={onClose}>
            {t('ui.close', '閉じる')}
          </button>
        </div>

        <section style={{ display: 'grid', gap: '0.75rem' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', letterSpacing: '0.05em' }}>{t('ui.options.gameplay', 'ゲームプレイ')}</h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={preferences.autoAdvance}
              onChange={(event) => onPreferencesChange({ autoAdvance: event.target.checked })}
            />
            {t('ui.options.auto-advance', 'テキストを自動で進める（証言パート）')}
          </label>

          <div>
            <div style={{ fontSize: '0.85rem', color: 'rgba(210, 224, 255, 0.8)' }}>
              {t('ui.options.text-speed', 'テキスト速度')}
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.4rem' }}>
              {(['normal', 'fast'] as PlayerPreferences['textSpeed'][]).map((speed) => (
                <label key={speed} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="radio"
                    name="text-speed"
                    value={speed}
                    checked={preferences.textSpeed === speed}
                    onChange={() => onPreferencesChange({ textSpeed: speed })}
                  />
                  {t(`ui.options.text-speed.${textSpeedLabels[speed]}`, speed === 'fast' ? '速い' : '標準')}
                </label>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.85rem', color: 'rgba(210, 224, 255, 0.8)' }}>
              {t('ui.options.text-scale', '文字サイズ')}
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.4rem' }}>
              {(['normal', 'large'] as PlayerPreferences['textScale'][]).map((scale) => (
                <label key={scale} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="radio"
                    name="text-scale"
                    value={scale}
                    checked={preferences.textScale === scale}
                    onChange={() => onPreferencesChange({ textScale: scale })}
                  />
                  {t(`ui.options.text-scale.${textScaleLabels[scale]}`, scale === 'large' ? '大きい' : '標準')}
                </label>
              ))}
            </div>
          </div>
        </section>

        {languages.length > 1 && onChangeLanguage && (
          <section style={{ display: 'grid', gap: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', letterSpacing: '0.05em' }}>{t('ui.language', '表示言語')}</h3>
            <select
              value={currentLanguage ?? languages[0]}
              onChange={(event) => onChangeLanguage(event.target.value)}
              style={{
                padding: '0.6rem 0.75rem',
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
          </section>
        )}

        <section style={{ display: 'grid', gap: '0.75rem' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', letterSpacing: '0.05em' }}>{t('ui.options.difficulty', '難易度')}</h3>
          <label style={{ fontSize: '0.85rem', color: 'rgba(210, 224, 255, 0.8)' }}>
            {t('ui.options.max-penalty', '残機（ペナルティ）')} : {maxPenalty}
          </label>
          <input
            type="range"
            min={3}
            max={7}
            value={maxPenalty}
            onChange={(event) => onSetMaxPenalty(Number(event.target.value))}
          />
        </section>

        <section style={{ display: 'grid', gap: '0.75rem' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', letterSpacing: '0.05em' }}>{t('ui.options.save-management', 'セーブ管理')}</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            <button type="button" className="primary-button" onClick={onManualSave}>
              {t('ui.options.save', 'セーブする')}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={onManualLoad}
              disabled={!hasSave || !onManualLoad}
            >
              {t('ui.options.load', 'ロードする')}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={onClearSave}
              disabled={!hasSave || !onClearSave}
            >
              {t('ui.options.clear', 'セーブ削除')}
            </button>
          </div>
          {persistenceFeedback && (
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'rgba(200, 220, 255, 0.75)' }}>{persistenceFeedback}</p>
          )}
        </section>
      </div>
    </div>
  )
}
