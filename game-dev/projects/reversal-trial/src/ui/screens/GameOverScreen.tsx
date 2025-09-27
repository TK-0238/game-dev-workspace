interface GameOverScreenProps {
  onRetry: () => void
  t: (key: string, fallback: string) => string
}

export const GameOverScreen = ({ onRetry, t }: GameOverScreenProps) => (
  <div className="overlay-fullscreen" role="dialog" aria-modal="true">
    <div className="card-panel">
      <h2 style={{ margin: 0, letterSpacing: '0.08em' }}>{t('ui.gameover.title', '審理中断')}</h2>
      <p style={{ margin: 0, fontSize: '0.95rem', color: 'rgba(244, 210, 218, 0.9)' }}>
        {t('ui.gameover.desc', 'ペナルティが尽きました。直前のセクションからやり直しましょう。')}
      </p>
      <button type="button" className="primary-button" onClick={onRetry}>
        {t('ui.retry', '再開する')}
      </button>
    </div>
  </div>
)
