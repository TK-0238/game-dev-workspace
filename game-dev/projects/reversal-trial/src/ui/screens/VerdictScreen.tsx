interface VerdictScreenProps {
  onReturn: () => void
  t: (key: string, fallback: string) => string
}

export const VerdictScreen = ({ onReturn, t }: VerdictScreenProps) => (
  <div className="overlay-fullscreen" role="dialog" aria-modal="true">
    <div className="card-panel">
      <h2 style={{ margin: 0, letterSpacing: '0.08em' }}>{t('ui.verdict.title', '審理終了')}</h2>
      <p style={{ margin: 0, fontSize: '0.95rem', lineHeight: 1.6 }}>
        {t('ui.verdict.desc', '今回の章はここまでです。調査と法廷の流れを拡張し、さらなる事件を追加できます。')}
      </p>
      <button type="button" className="primary-button" onClick={onReturn}>
        {t('ui.return-title', 'タイトルに戻る')}
      </button>
    </div>
  </div>
)
