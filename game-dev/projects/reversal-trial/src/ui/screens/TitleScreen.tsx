interface TitleScreenProps {
  onStart: () => void
}

export const TitleScreen = ({ onStart }: TitleScreenProps) => (
  <div className="overlay-fullscreen">
    <div className="card-panel" style={{ maxWidth: '520px' }}>
      <h1 style={{ margin: 0, fontSize: '2rem', letterSpacing: '0.1em' }}>逆光の弁証</h1>
      <p style={{ margin: 0, fontSize: '1rem', color: 'rgba(210, 224, 255, 0.85)', lineHeight: 1.6 }}>
        調査で集めた証拠を武器に、証言の矛盾を突いて真実へ導こう。
        独自の演出で描く法廷推理アドベンチャーのプロトタイプです。
      </p>
      <button type="button" className="primary-button" onClick={onStart}>
        事件を開始
      </button>
    </div>
  </div>
)

