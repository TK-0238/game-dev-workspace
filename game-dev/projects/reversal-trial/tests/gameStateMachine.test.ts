import { describe, expect, it } from 'vitest'
import { createSnapshotFromContext, initialGameContext } from '@game'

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
})
