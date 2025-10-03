import { assign, setup } from 'xstate'
import type {
  CaseDefinition,
  CaseSection,
  ContradictionEvaluation,
  CourtRuntime,
  EvidenceDefinition,
  GameDatabase,
  GameFlags,
  LocalizationBundle,
  SaveSnapshot,
  TestimonyDefinition,
} from '@core'
import { evaluateContradiction } from '@core'
import { createCourtRuntime, markPressed, moveLineIndex } from './runtime'

interface PressResult {
  lineId: string
  text: string
  givesHint?: string
}

export interface GameContext {
  db: GameDatabase | null
  caseId?: string
  sectionIndex: number
  penalty: number
  maxPenalty: number
  flags: GameFlags
  discoveredEvidence: string[]
  runtime?: CourtRuntime
  testimonyIndex: number
  lastEvaluation?: ContradictionEvaluation
  lastPress?: PressResult
  pendingEvidenceId?: string
  pendingLineId?: string
  localization?: LocalizationBundle
  language?: string
}

export type GameEvent =
  | { type: 'DB_LOADED'; db: GameDatabase }
  | { type: 'START_CASE'; caseId: string }
  | { type: 'ADVANCE_SECTION' }
  | { type: 'BEGIN_CROSS'; testimonyId?: string }
  | { type: 'NEXT_LINE' }
  | { type: 'PREV_LINE' }
  | { type: 'PRESS_LINE' }
  | { type: 'PRESENT_EVIDENCE'; evidenceId: string }
  | { type: 'ACKNOWLEDGE_RESULT' }
  | { type: 'RESTORE_SAVE'; snapshot: SaveSnapshot }
  | { type: 'SET_LANGUAGE'; language: string }
  | { type: 'SET_MAX_PENALTY'; value: number }
  | { type: 'RETRY_SECTION' }
  | { type: 'COMPLETE_TESTIMONY' }

export const initialGameContext: GameContext = {
  db: null,
  caseId: undefined,
  sectionIndex: 0,
  penalty: 5,
  maxPenalty: 5,
  flags: {},
  discoveredEvidence: [],
  runtime: undefined,
  testimonyIndex: 0,
  lastEvaluation: undefined,
  lastPress: undefined,
  pendingEvidenceId: undefined,
  pendingLineId: undefined,
  localization: undefined,
  language: undefined,
}

const ctxAssign = (updater: (context: GameContext, event: GameEvent) => Partial<GameContext>) =>
  assign<GameContext, GameEvent>(updater)

const uniquePush = (list: string[], item: string): string[] =>
  list.includes(item) ? list : [...list, item]

const getCase = (context: GameContext): CaseDefinition | undefined =>
  context.caseId && context.db ? context.db.cases[context.caseId] : undefined

const getSection = (context: GameContext): CaseSection | undefined => {
  const caseDef = getCase(context)
  return caseDef?.sections[context.sectionIndex]
}

const getTestimony = (context: GameContext, testimonyId?: string): TestimonyDefinition | undefined => {
  if (!context.db || !testimonyId) return undefined
  return context.db.testimonies[testimonyId]
}

const gatherInitialEvidence = (context: GameContext): string[] => {
  const caseDef = getCase(context)
  if (!caseDef) return []
  return [...new Set(caseDef.initialEvidence ?? [])]
}

const mergeInitialEvidence = (existing: string[], next: string[]): string[] =>
  Array.from(new Set([...existing, ...next]))

const applyFlagUpdates = (flags: GameFlags, updates?: { flag: string; value: boolean }[]): GameFlags => {
  if (!updates?.length) return flags
  return updates.reduce<GameFlags>((acc, entry) => {
    acc[entry.flag] = entry.value
    return acc
  }, { ...flags })
}

const applyEvidenceUpdates = (
  context: GameContext,
  updates?: { evidenceId: string; changes: Partial<EvidenceDefinition> }[],
): GameContext => {
  if (!updates?.length || !context.db) return context
  const nextDb: GameDatabase = {
    ...context.db,
    evidence: { ...context.db.evidence },
  }
  for (const update of updates) {
    const existing = nextDb.evidence[update.evidenceId]
    if (!existing) continue
    nextDb.evidence[update.evidenceId] = {
      ...existing,
      ...update.changes,
    }
  }
  return {
    ...context,
    db: nextDb,
  }
}

const resetCourtState = (): Partial<GameContext> => ({
  runtime: undefined,
  testimonyIndex: 0,
  lastEvaluation: undefined,
  lastPress: undefined,
  pendingEvidenceId: undefined,
  pendingLineId: undefined,
})

export const createSnapshotFromContext = (context: GameContext): SaveSnapshot | null => {
  if (!context.caseId) return null
  return {
    caseId: context.caseId,
    sectionIndex: context.sectionIndex,
    penalty: Math.max(0, Math.min(context.penalty, context.maxPenalty)),
    flags: { ...context.flags },
    discoveredEvidence: [...context.discoveredEvidence],
    language: context.language,
  }
}

const machineSetup = setup<GameContext, GameEvent>({
  types: {
    context: {} as GameContext,
    events: {} as GameEvent,
  },
  actions: {
    storeDatabase: ctxAssign((_, event) => {
      if (!event || event.type !== 'DB_LOADED') {
        return {}
      }
      const localizationEntries = Object.entries(event.db.localization ?? {})
      const defaultLocaleKey = event.db.localization?.ja ? 'ja' : localizationEntries[0]?.[0]
      const defaultLocale = defaultLocaleKey ? event.db.localization?.[defaultLocaleKey] : undefined
      return {
        db: event.db,
        localization: defaultLocale,
        language: defaultLocaleKey,
      }
    }),
    handlePress: ctxAssign((context) => {
      if (!context.runtime) return {}
      const line = context.runtime.lines[context.runtime.currentLineIndex]
      const runtime = markPressed(context.runtime, line.id)
      const section = getSection(context)
      const testimonyId = section?.testimonies?.[context.testimonyIndex]
      const testimony = getTestimony(context, testimonyId)
      if (!testimony) {
        return {
          runtime,
          lastPress: undefined,
        }
      }
      const response = testimony.press?.[line.id]
      let discoveredEvidence = context.discoveredEvidence
      if (response?.unlocksEvidenceId) {
        discoveredEvidence = uniquePush(discoveredEvidence, response.unlocksEvidenceId)
      }
      const lastPress: PressResult | undefined = response
        ? { lineId: line.id, text: response.text, givesHint: response.givesHint }
        : undefined
      return {
        runtime,
        lastPress,
        discoveredEvidence,
        lastEvaluation: undefined,
      }
    }),
    evaluateEvidence: ctxAssign((context) => {
      if (!context.runtime || !context.pendingLineId || !context.pendingEvidenceId) {
        return {}
      }
      const section = getSection(context)
      const testimonyId = section?.testimonies?.[context.testimonyIndex]
      const testimony = getTestimony(context, testimonyId)
      if (!testimony) return {}
      const result = evaluateContradiction({
        runtime: context.runtime,
        lineId: context.pendingLineId,
        evidenceId: context.pendingEvidenceId,
        contradictions: testimony.contradictions,
      })
      let penalty = context.penalty
      if (result.status === 'failure') {
        penalty = Math.max(0, penalty - result.penaltyCost)
      }
      const updatedFlags = applyFlagUpdates(context.flags, result.flagUpdates)
      let discoveredEvidence = context.discoveredEvidence
      if (result.updatedEvidence) {
        for (const entry of result.updatedEvidence) {
          discoveredEvidence = uniquePush(discoveredEvidence, entry.evidenceId)
        }
      }
      let nextContext: GameContext = {
        ...context,
        penalty,
        runtime: result.runtime,
        flags: updatedFlags,
        lastEvaluation: result,
        lastPress: undefined,
        pendingEvidenceId: undefined,
        pendingLineId: undefined,
        discoveredEvidence,
      }
      nextContext = applyEvidenceUpdates(nextContext, result.updatedEvidence)
      return nextContext
    }),
    restoreFromSnapshot: ctxAssign((context, event) => {
      if (event.type !== 'RESTORE_SAVE') return {}
      const snapshot = event.snapshot
      const base: Partial<GameContext> = {
        ...resetCourtState(),
        caseId: snapshot.caseId,
        sectionIndex: snapshot.sectionIndex,
        penalty: Math.max(0, Math.min(snapshot.penalty, context.maxPenalty)),
        flags: { ...snapshot.flags },
        discoveredEvidence: [...snapshot.discoveredEvidence],
        testimonyIndex: 0,
      }
      if (snapshot.language && context.db?.localization[snapshot.language]) {
        base.language = snapshot.language
        base.localization = context.db.localization[snapshot.language]
      }
      return base
    }),
  },
  guards: {
    caseExists: (context, event) => {
      if (!context.db || event.type !== 'START_CASE') return false
      return Boolean(context.db.cases[event.caseId])
    },
    caseExistsFromSave: (context, event) => {
      if (!context.db || event.type !== 'RESTORE_SAVE') return false
      return Boolean(context.db.cases[event.snapshot.caseId])
    },
    currentSectionIsInvestigation: (context) => getSection(context)?.type === 'investigation',
    currentSectionIsCourt: (context) => getSection(context)?.type === 'court',
    noMoreSections: (context) => {
      const caseDef = getCase(context)
      if (!caseDef) return true
      return context.sectionIndex >= caseDef.sections.length
    },
    hasMoreSections: (context) => {
      const caseDef = getCase(context)
      if (!caseDef) return false
      return context.sectionIndex + 1 < caseDef.sections.length
    },
    advanceCompletesCase: (context) => {
      const caseDef = getCase(context)
      if (!caseDef) return true
      return context.sectionIndex + 1 >= caseDef.sections.length
    },
    canPresentEvidence: (context) => Boolean(context.runtime && context.runtime.lines.length > 0),
    noPenaltyRemaining: (context) => context.penalty <= 0,
  },
})

export const gameStateMachine = machineSetup.createMachine({
  id: 'game',
  initial: 'uninitialized',
  context: () => ({ ...initialGameContext }),
  on: {
    ACKNOWLEDGE_RESULT: {
      actions: assign({ lastEvaluation: () => undefined }),
    },
    RESTORE_SAVE: {
      target: '.initializingSection',
      guard: 'caseExistsFromSave',
      actions: 'restoreFromSnapshot',
    },
    SET_LANGUAGE: {
      actions: ctxAssign((context, event) => {
        if (!context.db || event.type !== 'SET_LANGUAGE') {
          return {}
        }
        const bundle = context.db.localization[event.language]
        if (!bundle) {
          return {}
        }
        return {
          localization: bundle,
          language: event.language,
        }
      }),
    },
    SET_MAX_PENALTY: {
      actions: ctxAssign((context, event) => ({
        maxPenalty: event.value,
        penalty: Math.min(context.penalty, event.value),
      })),
    },
  },
  states: {
    uninitialized: {
      on: {
        DB_LOADED: {
          target: 'idle',
          actions: 'storeDatabase',
        },
      },
    },
    idle: {
      entry: assign(resetCourtState),
      on: {
        START_CASE: {
          target: 'initializingSection',
          guard: 'caseExists',
          actions: ctxAssign((context, event) => {
            if (event.type !== 'START_CASE') return {}
            const caseDef = context.db?.cases[event.caseId]
            return {
              caseId: event.caseId,
              sectionIndex: 0,
              penalty: context.maxPenalty,
              flags: {},
              discoveredEvidence: caseDef ? [...(caseDef.initialEvidence ?? [])] : [],
              testimonyIndex: 0,
            }
          }),
        },
      },
    },
    initializingSection: {
      entry: ctxAssign((context) => ({
        ...resetCourtState(),
        discoveredEvidence: context.caseId
          ? mergeInitialEvidence(context.discoveredEvidence, gatherInitialEvidence(context))
          : context.discoveredEvidence,
      })),
      always: [
        { target: 'investigation', guard: 'currentSectionIsInvestigation' },
        { target: 'courtTestimony', guard: 'currentSectionIsCourt' },
        { target: 'verdict', guard: 'noMoreSections' },
      ],
    },
    investigation: {
      on: {
        ADVANCE_SECTION: [
          {
            target: 'initializingSection',
            guard: 'hasMoreSections',
            actions: assign({ sectionIndex: (context) => context.sectionIndex + 1 }),
          },
          {
            target: 'verdict',
            guard: 'advanceCompletesCase',
          },
        ],
      },
    },
    courtTestimony: {
      entry: ctxAssign((context) => {
        const section = getSection(context)
        const testimonies = section?.testimonies ?? []
        const testimonyIndex = context.testimonyIndex < testimonies.length ? context.testimonyIndex : 0
        const testimonyId = testimonies[testimonyIndex]
        const testimony = getTestimony(context, testimonyId)
        return testimony
          ? {
              testimonyIndex,
              runtime: createCourtRuntime(testimony),
              lastPress: undefined,
              lastEvaluation: undefined,
            }
          : {}
      }),
      on: {
        BEGIN_CROSS: {
          target: 'courtCross',
        },
        COMPLETE_TESTIMONY: [
          {
            target: 'initializingSection',
            guard: 'hasMoreSections',
            actions: assign({ sectionIndex: (context) => context.sectionIndex + 1 }),
          },
          { target: 'verdict' },
        ],
      },
    },
    courtCross: {
      on: {
        NEXT_LINE: {
          actions: assign({
            runtime: (context) => (context.runtime ? moveLineIndex(context.runtime, 1) : context.runtime),
            lastPress: () => undefined,
          }),
        },
        PREV_LINE: {
          actions: assign({
            runtime: (context) => (context.runtime ? moveLineIndex(context.runtime, -1) : context.runtime),
            lastPress: () => undefined,
          }),
        },
        PRESS_LINE: {
          actions: 'handlePress',
        },
        PRESENT_EVIDENCE: {
          target: 'presentEvidence',
          guard: 'canPresentEvidence',
          actions: ctxAssign((context, event) => ({
            pendingEvidenceId: event.type === 'PRESENT_EVIDENCE' ? event.evidenceId : context.pendingEvidenceId,
            pendingLineId: context.runtime?.lines[context.runtime.currentLineIndex]?.id,
          })),
        },
        COMPLETE_TESTIMONY: [
          {
            target: 'initializingSection',
            guard: 'hasMoreSections',
            actions: assign({ sectionIndex: (context) => context.sectionIndex + 1 }),
          },
          { target: 'verdict' },
        ],
      },
    },
    presentEvidence: {
      entry: 'evaluateEvidence',
      always: [
        { target: 'gameOver', guard: 'noPenaltyRemaining' },
        { target: 'courtCross' },
      ],
    },
    verdict: {
      on: {
        ADVANCE_SECTION: {
          target: 'idle',
          actions: assign({ caseId: () => undefined }),
        },
      },
    },
    gameOver: {
      on: {
        RETRY_SECTION: {
          target: 'initializingSection',
          actions: ctxAssign((context) => ({
            ...resetCourtState(),
            penalty: context.maxPenalty,
          })),
        },
      },
    },
  },
})
