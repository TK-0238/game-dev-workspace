import { useCallback, useEffect, useRef, useState } from 'react'
import type { SaveFile } from '@core'
import { clearSave, createSaveFile, loadSave, persistSave } from '../services/saveManager'
import { createSnapshotFromContext, gameStateMachine, type GameContext, type GameEvent } from '../services/gameStateMachine'
import type { StateFrom } from 'xstate'

export type GameState = StateFrom<typeof gameStateMachine>

export interface UseGamePersistenceResult {
  latestSave: SaveFile | null
  hasSave: boolean
  error: string | null
  saveManually: () => boolean
  loadLatestSave: () => boolean
  clearSavedGame: () => void
  lastAction: 'manualSave' | 'load' | 'clear' | null
}

const serialiseSnapshot = (context: GameContext): string | null => {
  const snapshot = createSnapshotFromContext(context)
  return snapshot ? JSON.stringify(snapshot) : null
}

export const useGamePersistence = (state: GameState, send: (event: GameEvent) => void): UseGamePersistenceResult => {
  const [latestSave, setLatestSave] = useState<SaveFile | null>(() => loadSave())
  const [error, setError] = useState<string | null>(null)
  const lastSnapshotRef = useRef<string | null>(latestSave ? JSON.stringify(latestSave.snapshot) : null)
  const [lastAction, setLastAction] = useState<'manualSave' | 'load' | 'clear' | null>(null)

  useEffect(() => {
    if (!state.changed) return
    const snapshot = createSnapshotFromContext(state.context)
    if (!snapshot) return
    const serialised = JSON.stringify(snapshot)
    if (serialised === lastSnapshotRef.current) return
    const saveFile = createSaveFile(snapshot)
    persistSave(saveFile)
    lastSnapshotRef.current = serialised
    setLatestSave(saveFile)
    setError(null)
    setLastAction('manualSave')
  }, [state])

  const saveManually = useCallback(() => {
    const snapshot = createSnapshotFromContext(state.context)
    if (!snapshot) {
      setError('セーブできる進行状況がありません。')
      setLastAction(null)
      return false
    }
    const saveFile = createSaveFile(snapshot)
    persistSave(saveFile)
    lastSnapshotRef.current = JSON.stringify(snapshot)
    setLatestSave(saveFile)
    setError(null)
    setLastAction('manualSave')
    return true
  }, [state.context])

  const loadLatestSave = useCallback(() => {
    const file = loadSave() ?? latestSave
    if (!file) {
      setError('保存データが見つかりません。')
      setLastAction(null)
      return false
    }
    if (!state.context.db) {
      setError('データを読み込み中です。')
      setLastAction(null)
      return false
    }
    send({ type: 'RESTORE_SAVE', snapshot: file.snapshot })
    lastSnapshotRef.current = JSON.stringify(file.snapshot)
    setError(null)
    setLastAction('load')
    return true
  }, [latestSave, send, state.context.db])

  const clearSavedGameWrapper = useCallback(() => {
    clearSave()
    setLatestSave(null)
    lastSnapshotRef.current = null
    setLastAction('clear')
  }, [])

  return {
    latestSave,
    hasSave: Boolean(latestSave),
    error,
    saveManually,
    loadLatestSave,
    clearSavedGame: clearSavedGameWrapper,
    lastAction,
  }
}
