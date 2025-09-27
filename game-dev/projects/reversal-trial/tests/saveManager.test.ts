import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SaveSnapshot } from '@core'
import { clearSave, createSaveFile, loadSave, persistSave } from '@game'

const snapshot: SaveSnapshot = {
  caseId: 'case01',
  sectionIndex: 1,
  penalty: 3,
  flags: { investigated: true },
  discoveredEvidence: ['e_watch', 'e_photo'],
}

describe('saveManager', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('saves and restores snapshot data', () => {
    const saveFile = createSaveFile(snapshot, () => '2025-09-26T12:00:00Z')
    persistSave(saveFile)

    const loaded = loadSave()
    expect(loaded).toBeTruthy()
    expect(loaded?.snapshot.caseId).toBe('case01')
    expect(loaded?.snapshot.discoveredEvidence).toContain('e_photo')
    expect(loaded?.timestamp).toBe('2025-09-26T12:00:00Z')
  })

  it('returns null when corrupted data is stored', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    localStorage.setItem('reversal_trial_save', 'invalid')
    expect(loadSave()).toBeNull()
    spy.mockRestore()
  })

  it('clears saved data', () => {
    const saveFile = createSaveFile(snapshot)
    persistSave(saveFile)
    clearSave()
    expect(loadSave()).toBeNull()
  })
})

