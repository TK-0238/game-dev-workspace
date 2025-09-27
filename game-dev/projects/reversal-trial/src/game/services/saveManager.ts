import CryptoJS from 'crypto-js'
import type { SaveFile, SaveSnapshot } from '@core'

const STORAGE_KEY = 'reversal_trial_save'
const SECRET = 'reversal_trial_secret_v1'
const SAVE_VERSION = 1

type Clock = () => string

const encode = (payload: object): string =>
  CryptoJS.AES.encrypt(JSON.stringify(payload), SECRET).toString()

const decode = (cipherText: string): unknown => {
  const bytes = CryptoJS.AES.decrypt(cipherText, SECRET)
  const raw = bytes.toString(CryptoJS.enc.Utf8)
  if (!raw) {
    throw new Error('Failed to decode save data')
  }
  return JSON.parse(raw)
}

export const createSaveFile = (snapshot: SaveSnapshot, now: Clock = () => new Date().toISOString()): SaveFile => ({
  version: SAVE_VERSION,
  timestamp: now(),
  snapshot,
})

export const persistSave = (saveFile: SaveFile) => {
  const encoded = encode(saveFile)
  localStorage.setItem(STORAGE_KEY, encoded)
}

export const loadSave = (): SaveFile | null => {
  const payload = localStorage.getItem(STORAGE_KEY)
  if (!payload) return null
  try {
    const parsed = decode(payload)
    if (typeof parsed !== 'object' || parsed === null) return null
    const candidate = parsed as Partial<SaveFile>
    if (candidate.version !== SAVE_VERSION || !candidate.snapshot || !candidate.timestamp) {
      return null
    }
    return candidate as SaveFile
  } catch (error) {
    console.error('Failed to load save data', error)
    return null
  }
}

export const clearSave = () => localStorage.removeItem(STORAGE_KEY)

