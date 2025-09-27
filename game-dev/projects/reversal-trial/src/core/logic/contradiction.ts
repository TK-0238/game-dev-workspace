import type {
  ContradictionDefinition,
  CourtRuntime,
  CourtRuntimeLine,
  EvidenceDefinition,
} from '../types'

export type ContradictionStatus = 'success' | 'failure'

export interface ContradictionEvaluation {
  status: ContradictionStatus
  penaltyCost: number
  runtime: CourtRuntime
  contradiction?: ContradictionDefinition
  updatedEvidence?: { evidenceId: string; changes: Partial<EvidenceDefinition> }[]
  flagUpdates?: { flag: string; value: boolean }[]
  hint?: string
}

export interface EvaluateContradictionArgs {
  runtime: CourtRuntime
  lineId: string
  evidenceId: string
  contradictions?: ContradictionDefinition[]
}

const cloneRuntime = (runtime: CourtRuntime): CourtRuntime => ({
  testimonyId: runtime.testimonyId,
  lines: runtime.lines.map((line) => ({ ...line } as CourtRuntimeLine)),
  currentLineIndex: runtime.currentLineIndex,
  pressedLines: { ...runtime.pressedLines },
  revealedContradictions: [...runtime.revealedContradictions],
  dynamicLineCounter: runtime.dynamicLineCounter,
})

export const evaluateContradiction = ({
  runtime,
  lineId,
  evidenceId,
  contradictions,
}: EvaluateContradictionArgs): ContradictionEvaluation => {
  const workingRuntime = cloneRuntime(runtime)
  const matches = contradictions?.find((item) => item.lineId === lineId)
  if (!matches) {
    return {
      status: 'failure',
      penaltyCost: 1,
      runtime: workingRuntime,
    }
  }

  const isCorrectEvidence = matches.evidenceId === evidenceId
  if (!isCorrectEvidence) {
    return {
      status: 'failure',
      penaltyCost: matches.onFailPenalty ?? 1,
      runtime: workingRuntime,
      contradiction: matches,
      hint: matches.hint,
    }
  }

  workingRuntime.revealedContradictions.push({ lineId, evidenceId })

  const success = matches.onSuccess
  if (success.addLine) {
    const insertAfterIndex = workingRuntime.lines.findIndex((line) => line.id === success.addLine?.after)
    const generatedId =
      success.addLine.id ?? `${success.addLine.after}_extra_${workingRuntime.dynamicLineCounter + 1}`
    const newLine: CourtRuntimeLine = {
      id: generatedId,
      text: success.addLine.text,
      dynamic: true,
    }
    if (insertAfterIndex >= 0) {
      workingRuntime.lines.splice(insertAfterIndex + 1, 0, newLine)
      if (insertAfterIndex < workingRuntime.currentLineIndex) {
        workingRuntime.currentLineIndex += 1
      }
    } else {
      workingRuntime.lines.push(newLine)
    }
    workingRuntime.dynamicLineCounter += 1
  }

  return {
    status: 'success',
    penaltyCost: 0,
    runtime: workingRuntime,
    contradiction: matches,
    updatedEvidence: success.updateEvidence,
    flagUpdates: success.setFlag,
  }
}

