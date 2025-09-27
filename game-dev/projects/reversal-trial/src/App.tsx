import { useEffect, useMemo, useState } from 'react'
import { useMachine } from '@xstate/react'
import type { CaseDefinition, CaseSection, EvidenceDefinition, TestimonyDefinition } from '@core'
import { loadGameDatabase } from '@game'
import { gameStateMachine } from '@game/services/gameStateMachine'
import { CourtScreen } from '@ui/screens/CourtScreen'
import { GameOverScreen } from '@ui/screens/GameOverScreen'
import { InvestigationScreen } from '@ui/screens/InvestigationScreen'
import { LoadingScreen } from '@ui/screens/LoadingScreen'
import { TitleScreen } from '@ui/screens/TitleScreen'
import { VerdictScreen } from '@ui/screens/VerdictScreen'

const useGameData = () => {
  const [state, send] = useMachine(gameStateMachine)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadGameDatabase()
      .then((db) => {
        if (cancelled) return
        send({ type: 'DB_LOADED', db })
        setLoading(false)
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) {
          setError('データの読み込みに失敗しました。')
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [send])

  return { state, send, loading, error }
}

const selectCase = (caseId: string | undefined, cases: Record<string, CaseDefinition> | undefined) =>
  caseId && cases ? cases[caseId] : undefined

const selectSection = (caseDef: CaseDefinition | undefined, sectionIndex: number): CaseSection | undefined =>
  caseDef?.sections[sectionIndex]

const selectTestimony = (
  dbTestimonies: Record<string, TestimonyDefinition> | undefined,
  testimonyId: string | undefined,
): TestimonyDefinition | undefined => (testimonyId && dbTestimonies ? dbTestimonies[testimonyId] : undefined)

export const App = () => {
  const { state, send, loading, error } = useGameData()
  const { context } = state

  const caseDef = selectCase(context.caseId, context.db?.cases)
  const section = selectSection(caseDef, context.sectionIndex)
  const testimony = selectTestimony(context.db?.testimonies, context.runtime?.testimonyId ?? section?.testimonies?.[context.testimonyIndex])
  const witness = testimony && context.db ? context.db.characters[testimony.witnessId] : undefined
  const evidenceList: EvidenceDefinition[] = useMemo(
    () => (context.db ? Object.values(context.db.evidence) : []),
    [context.db],
  )

  const defaultCaseId = useMemo(() => {
    if (!context.db) return undefined
    const keys = Object.keys(context.db.cases)
    return keys[0]
  }, [context.db])

  const isCourtPhase = state.matches('courtTestimony') || state.matches('courtCross') || state.matches('presentEvidence')
  const phase: 'testimony' | 'cross' = state.matches('courtCross') || state.matches('presentEvidence') ? 'cross' : 'testimony'

  if (loading) {
    return <LoadingScreen />
  }

  if (error) {
    return (
      <div className="overlay-fullscreen">
        <div className="card-panel">
          <p>{error}</p>
        </div>
      </div>
    )
  }

  if (state.matches('idle') && !context.caseId) {
    return defaultCaseId ? <TitleScreen onStart={() => send({ type: 'START_CASE', caseId: defaultCaseId })} /> : null
  }

  if (state.matches('investigation')) {
    return (
      <InvestigationScreen
        caseDef={caseDef}
        section={section}
        evidence={evidenceList}
        discoveredEvidence={context.discoveredEvidence}
        onAdvance={() => send({ type: 'ADVANCE_SECTION' })}
      />
    )
  }

  return (
    <>
      {isCourtPhase && (
        <CourtScreen
          phase={phase}
          runtime={context.runtime}
          testimony={testimony}
          witness={witness}
          penalty={context.penalty}
          maxPenalty={context.maxPenalty}
          discoveredEvidence={context.discoveredEvidence}
          evidence={evidenceList}
          lastEvaluation={context.lastEvaluation}
          lastPress={context.lastPress}
          onNextLine={() => send({ type: 'NEXT_LINE' })}
          onPrevLine={() => send({ type: 'PREV_LINE' })}
          onPressLine={() => send({ type: 'PRESS_LINE' })}
          onPresentEvidence={(evidenceId) => send({ type: 'PRESENT_EVIDENCE', evidenceId })}
          onBeginCross={() => send({ type: 'BEGIN_CROSS' })}
          onCompleteTestimony={() => send({ type: 'COMPLETE_TESTIMONY' })}
          onAcknowledgeResult={() => send({ type: 'ACKNOWLEDGE_RESULT' })}
        />
      )}

      {state.matches('verdict') && <VerdictScreen onReturn={() => send({ type: 'ADVANCE_SECTION' })} />}
      {state.matches('gameOver') && <GameOverScreen onRetry={() => send({ type: 'RETRY_SECTION' })} />}
    </>
  )
}

export default App

