import { useEffect, useMemo, useState } from 'react'
import type {
  CharacterDefinition,
  ContradictionEvaluation,
  CourtRuntime,
  EvidenceDefinition,
  TestimonyDefinition,
} from '@core'
import { DialogueBox } from '../components/DialogueBox'
import { EvidenceSelector } from '../components/EvidenceSelector'
import { LogPanel } from '../components/LogPanel'
import { PenaltyMeter } from '../components/PenaltyMeter'

type CourtPhase = 'testimony' | 'cross'

type LastPress = {
  lineId: string
  text: string
  givesHint?: string
}

interface CourtScreenProps {
  phase: CourtPhase
  runtime?: CourtRuntime
  testimony?: TestimonyDefinition
  witness?: CharacterDefinition
  penalty: number
  maxPenalty: number
  discoveredEvidence: string[]
  evidence: EvidenceDefinition[]
  lastEvaluation?: ContradictionEvaluation
  lastPress?: LastPress
  onNextLine: () => void
  onPrevLine: () => void
  onPressLine: () => void
  onPresentEvidence: (evidenceId: string) => void
  onBeginCross: () => void
  onCompleteTestimony: () => void
  onAcknowledgeResult: () => void
}

export const CourtScreen = ({
  phase,
  runtime,
  testimony,
  witness,
  penalty,
  maxPenalty,
  discoveredEvidence,
  evidence,
  lastEvaluation,
  lastPress,
  onNextLine,
  onPrevLine,
  onPressLine,
  onPresentEvidence,
  onBeginCross,
  onCompleteTestimony,
  onAcknowledgeResult,
}: CourtScreenProps) => {
  const [showEvidence, setShowEvidence] = useState(false)
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | undefined>()
  const [showLog, setShowLog] = useState(false)
  const [logEntries, setLogEntries] = useState<string[]>([])
  const [showOptions, setShowOptions] = useState(false)

  const currentLine = runtime ? runtime.lines[runtime.currentLineIndex] : undefined
  const canNavigate = Boolean(runtime && runtime.lines.length > 1)
  const isCrossExam = phase === 'cross'

  useEffect(() => {
    setLogEntries([])
  }, [testimony?.id])

  useEffect(() => {
    if (!currentLine) return
    setLogEntries((entries) => {
      const last = entries[entries.length - 1]
      if (last === currentLine.text) return entries
      return [...entries, currentLine.text]
    })
  }, [currentLine?.id, currentLine?.text])

  useEffect(() => {
    if (!showEvidence) {
      setSelectedEvidenceId(undefined)
    } else if (!selectedEvidenceId) {
      setSelectedEvidenceId(discoveredEvidence[0])
    }
  }, [showEvidence, discoveredEvidence, selectedEvidenceId])

  useEffect(() => {
    if (lastEvaluation) {
      const timer = window.setTimeout(() => {
        onAcknowledgeResult()
      }, 4500)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [lastEvaluation, onAcknowledgeResult])

  const hintText = useMemo(() => {
    if (lastEvaluation?.status === 'failure') {
      return lastEvaluation.hint ?? '証言の矛盾をもう一度確認しよう。'
    }
    return lastPress?.givesHint
  }, [lastEvaluation, lastPress])

  const feedback = useMemo(() => {
    if (!lastEvaluation) return undefined
    if (lastEvaluation.status === 'success') {
      return {
        tone: 'success' as const,
        message: '矛盾を突いた！証言が揺らいでいる。',
      }
    }
    return {
      tone: 'failure' as const,
      message: 'この証拠では食い違いを示せない。手がかりを見直そう。',
    }
  }, [lastEvaluation])

  return (
    <div className="screen-container">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem', letterSpacing: '0.08em' }}>
            {testimony ? '証言記録' : '法廷'}
          </h1>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'rgba(202, 214, 255, 0.75)' }}>
            {phase === 'testimony' ? '証言を確認中' : '反対尋問'}
          </p>
        </div>
        <PenaltyMeter current={penalty} max={maxPenalty} />
      </header>

      <div className="hero-stage">
        <div className="hero-portrait">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{witness?.name ?? '証人'}</h2>
            <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem' }}>{witness?.profile ?? '証人情報は登録されていません。'}</p>
          </div>
        </div>
        <div className="hero-backdrop" />
      </div>

      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <button type="button" className="secondary-button" onClick={onPrevLine} disabled={!canNavigate}>
          ← 前へ
        </button>
        <div style={{ flex: 1 }}>
          <DialogueBox
            speaker={witness?.name}
            text={currentLine?.text ?? '証言が読み込まれていません。'}
            hint={hintText}
            instant={!isCrossExam}
          />
        </div>
        <button type="button" className="secondary-button" onClick={onNextLine} disabled={!canNavigate}>
          次へ →
        </button>
      </div>

      {feedback && (
        <div className={`feedback-panel ${feedback.tone}`}>
          {feedback.message}
        </div>
      )}

      <div className="command-bar">
        {isCrossExam ? (
          <button type="button" className="command-button" onClick={onPressLine} disabled={!runtime}>
            追及する
          </button>
        ) : (
          <button type="button" className="command-button" onClick={onBeginCross}>
            反証に移る
          </button>
        )}
        <button
          type="button"
          className="command-button"
          onClick={() => setShowEvidence((value) => !value)}
          disabled={!isCrossExam}
        >
          証拠を提示
        </button>
        <button type="button" className="command-button" onClick={() => setShowLog((value) => !value)}>
          記録
        </button>
        <button type="button" className="command-button" onClick={() => setShowOptions(true)}>
          設定
        </button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
        <button
          type="button"
          className="secondary-button"
          onClick={onCompleteTestimony}
          disabled={!isCrossExam}
        >
          証言終了
        </button>
      </div>

      {showEvidence && (
        <EvidenceSelector
          evidence={evidence}
          discoveredIds={discoveredEvidence}
          selectedId={selectedEvidenceId}
          onSelect={setSelectedEvidenceId}
          onConfirm={() => {
            if (selectedEvidenceId) {
              onPresentEvidence(selectedEvidenceId)
              setShowEvidence(false)
            }
          }}
          onCancel={() => setShowEvidence(false)}
        />
      )}

      {showLog && <LogPanel entries={logEntries} onClose={() => setShowLog(false)} />}

      {showOptions && (
        <div className="overlay-fullscreen" role="dialog" aria-modal="true">
          <div className="card-panel">
            <h2 style={{ margin: 0, letterSpacing: '0.08em' }}>設定</h2>
            <p style={{ margin: 0, fontSize: '0.95rem', color: 'rgba(215, 226, 255, 0.8)' }}>
              文字速度やオート進行のカスタマイズは次のバージョンで提供予定です。
            </p>
            <button type="button" className="primary-button" onClick={() => setShowOptions(false)}>
              閉じる
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

