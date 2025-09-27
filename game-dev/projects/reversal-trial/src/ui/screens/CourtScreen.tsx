import { useEffect, useMemo, useState } from 'react'
import type {
  CharacterDefinition,
  ContradictionEvaluation,
  CourtRuntime,
  EvidenceDefinition,
  TestimonyDefinition,
} from '@core'
import type { PlayerPreferences } from '@game'
import { DialogueBox } from '../components/DialogueBox'
import { EvidenceSelector } from '../components/EvidenceSelector'
import { LogPanel } from '../components/LogPanel'
import { OptionsDialog } from '../components/OptionsDialog'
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
  t: (key: string, fallback: string) => string
  currentLanguage?: string
  languages: string[]
  onChangeLanguage?: (language: string) => void
  onManualSave: () => boolean
  onManualLoad?: () => boolean
  onClearSave?: () => void
  persistenceMessage?: string
  persistenceAction: 'manualSave' | 'load' | 'clear' | null
  preferences: PlayerPreferences
  onPreferencesChange: (updates: Partial<PlayerPreferences>) => void
  hasSave: boolean
  onSetMaxPenalty: (value: number) => void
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
  t,
  currentLanguage,
  languages,
  onChangeLanguage,
  onManualSave,
  onManualLoad,
  onClearSave,
  persistenceAction,
  preferences,
  onPreferencesChange,
  hasSave,
  onSetMaxPenalty,
  persistenceMessage,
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
  const [lineCompleted, setLineCompleted] = useState(false)

  const currentLine = runtime ? runtime.lines[runtime.currentLineIndex] : undefined
  const canNavigate = Boolean(runtime && runtime.lines.length > 1)
  const isCrossExam = phase === 'cross'

  useEffect(() => {
    setLogEntries([])
  }, [testimony?.id])

  const currentLineId = currentLine?.id
  const currentLineText = currentLine?.text

  useEffect(() => {
    setLineCompleted(false)
  }, [currentLineId])

  useEffect(() => {
    if (!currentLineId || !currentLineText) return
    setLogEntries((entries) => {
      const last = entries[entries.length - 1]
      if (last === currentLineText) return entries
      return [...entries, currentLineText]
    })
  }, [currentLineId, currentLineText])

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
      return lastEvaluation.hint ?? t('ui.hint.retry', '証言の矛盾をもう一度確認しよう。')
    }
    return lastPress?.givesHint
  }, [lastEvaluation, lastPress, t])

  const feedback = useMemo(() => {
    if (!lastEvaluation) return undefined
    if (lastEvaluation.status === 'success') {
      return {
        tone: 'success' as const,
        message: t('ui.feedback.success', '矛盾を突いた！証言が揺らいでいる。'),
      }
    }
    return {
      tone: 'failure' as const,
      message: t('ui.feedback.failure', 'この証拠では食い違いを示せない。手がかりを見直そう。'),
    }
  }, [lastEvaluation, t])

  const textSpeed = preferences.textSpeed === 'fast' ? 10 : 18
  const dialogueClassName = preferences.textScale === 'large' ? 'dialogue-text large' : 'dialogue-text'

  useEffect(() => {
    if (!preferences.autoAdvance || isCrossExam || !lineCompleted || !runtime) return
    if (showEvidence || showLog || showOptions || lastEvaluation) return
    if (runtime.currentLineIndex >= runtime.lines.length - 1) return
    const delay = preferences.textSpeed === 'fast' ? 900 : 1500
    const timer = window.setTimeout(() => {
      onNextLine()
    }, delay)
    return () => window.clearTimeout(timer)
  }, [
    preferences.autoAdvance,
    preferences.textSpeed,
    isCrossExam,
    lineCompleted,
    runtime,
    showEvidence,
    showLog,
    showOptions,
    lastEvaluation,
    onNextLine,
  ])

  return (
    <div className="screen-container">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem', letterSpacing: '0.08em' }}>
            {testimony ? t('ui.testimony-record', '証言記録') : t('ui.court', '法廷')}
          </h1>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'rgba(202, 214, 255, 0.75)' }}>
            {phase === 'testimony'
              ? t('ui.phase.testimony', '証言を確認中')
              : t('ui.phase.cross', '反対尋問')}
          </p>
        </div>
        <PenaltyMeter current={penalty} max={maxPenalty} />
      </header>

      <div className="hero-stage">
        <div className="hero-portrait">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{witness?.name ?? t('ui.witness', '証人')}</h2>
            <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem' }}>
              {witness?.profile ?? t('ui.no-witness-info', '証人情報は登録されていません。')}
            </p>
          </div>
        </div>
        <div className="hero-backdrop" />
      </div>

      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <button type="button" className="secondary-button" onClick={onPrevLine} disabled={!canNavigate}>
          ← {t('ui.prev', '前へ')}
        </button>
        <div style={{ flex: 1 }}>
          <DialogueBox
            speaker={witness?.name}
            text={currentLine?.text ?? t('ui.no-testimony', '証言が読み込まれていません。')}
            hint={hintText}
            instant={!isCrossExam}
            speed={textSpeed}
            textClassName={dialogueClassName}
            onComplete={() => setLineCompleted(true)}
          />
        </div>
        <button type="button" className="secondary-button" onClick={onNextLine} disabled={!canNavigate}>
          {t('ui.next', '次へ')} →
        </button>
      </div>

      {feedback && (
        <div className={`feedback-panel ${feedback.tone}`}>
          {feedback.message}
        </div>
      )}

      {persistenceMessage && (
        <div className="feedback-panel failure" style={{ marginTop: '0.75rem' }}>
          {persistenceMessage}
        </div>
      )}

      <div className="command-bar">
        {isCrossExam ? (
          <button type="button" className="command-button" onClick={onPressLine} disabled={!runtime}>
            {t('ui.press', '追及する')}
          </button>
        ) : (
          <button type="button" className="command-button" onClick={onBeginCross}>
            {t('ui.begin-cross', '反証に移る')}
          </button>
        )}
        <button
          type="button"
          className="command-button"
          onClick={() => setShowEvidence((value) => !value)}
          disabled={!isCrossExam}
        >
          {t('ui.present', '証拠を提示')}
        </button>
        <button type="button" className="command-button" onClick={() => setShowLog((value) => !value)}>
          {t('ui.record', '記録')}
        </button>
        <button type="button" className="command-button" onClick={() => setShowOptions(true)}>
          {t('ui.option', '設定')}
        </button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
        <button
          type="button"
          className="secondary-button"
          onClick={onCompleteTestimony}
          disabled={!isCrossExam}
        >
          {t('ui.complete-testimony', '証言終了')}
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

      <OptionsDialog
        isOpen={showOptions}
        onClose={() => setShowOptions(false)}
        t={t}
        preferences={preferences}
        onPreferencesChange={onPreferencesChange}
        languages={languages}
        currentLanguage={currentLanguage}
        onChangeLanguage={onChangeLanguage}
        onManualSave={onManualSave}
        onManualLoad={onManualLoad}
        onClearSave={onClearSave}
        hasSave={hasSave}
        persistenceAction={persistenceAction}
        persistenceMessage={persistenceMessage}
        maxPenalty={maxPenalty}
        onSetMaxPenalty={onSetMaxPenalty}
      />
    </div>
  )
}
