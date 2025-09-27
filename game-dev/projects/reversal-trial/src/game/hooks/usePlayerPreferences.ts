import { useCallback, useEffect, useState } from 'react'

export type TextSpeed = 'normal' | 'fast'
export type TextScale = 'normal' | 'large'

export interface PlayerPreferences {
  autoAdvance: boolean
  textSpeed: TextSpeed
  textScale: TextScale
}

const STORAGE_KEY = 'reversal_trial_preferences_v1'

const defaultPreferences: PlayerPreferences = {
  autoAdvance: false,
  textSpeed: 'normal',
  textScale: 'normal',
}

const parsePreferences = (raw: string | null): PlayerPreferences => {
  if (!raw) return defaultPreferences
  try {
    const parsed = JSON.parse(raw) as Partial<PlayerPreferences>
    return {
      autoAdvance: parsed.autoAdvance ?? defaultPreferences.autoAdvance,
      textSpeed: parsed.textSpeed === 'fast' ? 'fast' : defaultPreferences.textSpeed,
      textScale: parsed.textScale === 'large' ? 'large' : defaultPreferences.textScale,
    }
  } catch (error) {
    console.warn('Failed to parse player preferences', error)
    return defaultPreferences
  }
}

export const usePlayerPreferences = () => {
  const [preferences, setPreferences] = useState<PlayerPreferences>(() =>
    parsePreferences(typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null),
  )

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
    } catch (error) {
      console.warn('Failed to persist player preferences', error)
    }
  }, [preferences])

  const updatePreferences = useCallback((updates: Partial<PlayerPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...updates }))
  }, [])

  return { preferences, updatePreferences }
}
