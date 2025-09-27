interface VerdictScreenProps {
  onReturn: () => void
}

export const VerdictScreen = ({ onReturn }: VerdictScreenProps) => (
  <div className="overlay-fullscreen" role="dialog" aria-modal="true">
    <div className="card-panel">
      <h2 style={{ margin: 0, letterSpacing: '0.08em' }}>審理終了</h2>
      <p style={{ margin: 0, fontSize: '0.95rem', lineHeight: 1.6 }}>
        今回の章はここまでです。調査と法廷の流れを拡張し、さらなる事件を追加できます。
      </p>
      <button type="button" className="primary-button" onClick={onReturn}>
        タイトルに戻る
      </button>
    </div>
  </div>
)

