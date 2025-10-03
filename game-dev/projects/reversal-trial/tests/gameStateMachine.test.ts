import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'
import type { GameDatabase } from '@core'
import { createSnapshotFromContext, gameStateMachine, initialGameContext } from '@game'

describe('createSnapshotFromContext', () => {
  it('serialises the current context into a snapshot when a case is active', () => {
    const context = {
      ...initialGameContext,
      caseId: 'case01',
      sectionIndex: 1,
      penalty: 3,
      maxPenalty: 5,
      flags: { investigated: true },
      discoveredEvidence: ['e_watch', 'e_photo'],
      language: 'ja',
    }

    const snapshot = createSnapshotFromContext(context)
    expect(snapshot).toEqual({
      caseId: 'case01',
      sectionIndex: 1,
      penalty: 3,
      flags: { investigated: true },
      discoveredEvidence: ['e_watch', 'e_photo'],
      language: 'ja',
    })
  })

  it('returns null when no case has started', () => {
    const snapshot = createSnapshotFromContext(initialGameContext)
    expect(snapshot).toBeNull()
  })

  it('clamps penalty to maxPenalty', () => {
    const context = {
      ...initialGameContext,
      caseId: 'case01',
      sectionIndex: 0,
      penalty: 7,
      maxPenalty: 5,
      flags: {},
      discoveredEvidence: [],
    }

    const snapshot = createSnapshotFromContext(context)
    expect(snapshot?.penalty).toBe(5)
  })

  it('clamps restored penalty to zero when snapshot penalty is negative', () => {
    const db: GameDatabase = {
      cases: {
        case01: {
          id: 'case01',
          title: 'Test Case',
          sections: [
            {
              id: 'sec1',
              type: 'investigation',
            },
          ],
          initialEvidence: [],
        },
      },
      evidence: {},
      testimonies: {},
      characters: {},
      localization: {},
    }

    const actor = createActor(gameStateMachine)
    actor.start()
    actor.send({ type: 'DB_LOADED', db })

    actor.send({
      type: 'RESTORE_SAVE',
      snapshot: {
        caseId: 'case01',
        sectionIndex: 0,
        penalty: -3,
        flags: {},
        discoveredEvidence: [],
      },
    })

    expect(actor.getSnapshot().context.penalty).toBe(0)
    actor.stop()
  })
})
