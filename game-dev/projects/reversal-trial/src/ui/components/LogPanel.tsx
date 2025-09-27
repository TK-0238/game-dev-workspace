interface LogPanelProps {
  entries: string[]
  onClose: () => void
}

export const LogPanel = ({ entries, onClose }: LogPanelProps) => (
  <aside className="log-panel" aria-label="ログ">
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
      <h3 style={{ margin: 0, fontSize: '0.95rem', letterSpacing: '0.08em' }}>会話ログ</h3>
      <button type="button" className="secondary-button" onClick={onClose}>
        閉じる
      </button>
    </div>
    {entries.map((line, index) => (
      <p key={`${index}-${line.slice(0, 12)}`} className="log-entry">
        {line}
      </p>
    ))}
    {!entries.length && <p>まだログはありません。</p>}
  </aside>
)

