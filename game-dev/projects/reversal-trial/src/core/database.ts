import {
  zCaseArray,
  zCaseDefinition,
  zCharacterArray,
  zCharacterDefinition,
  zEvidenceArray,
  zEvidenceDefinition,
  zLocalizationBundle,
  zLocalizationDatabase,
  zTestimonyArray,
  zTestimonyDefinition,
} from './schemas'
import type {
  CaseDefinition,
  CharacterDefinition,
  EvidenceDefinition,
  GameDatabase,
  LocalizationBundle,
  TestimonyDefinition,
} from './types'

export const validateCaseDefinition = (input: unknown): CaseDefinition => zCaseDefinition.parse(input)
export const validateEvidenceDefinition = (input: unknown): EvidenceDefinition =>
  zEvidenceDefinition.parse(input)
export const validateTestimonyDefinition = (input: unknown): TestimonyDefinition =>
  zTestimonyDefinition.parse(input)
export const validateCharacterDefinition = (input: unknown): CharacterDefinition =>
  zCharacterDefinition.parse(input)
export const validateLocalizationBundle = (input: unknown): LocalizationBundle =>
  zLocalizationBundle.parse(input)

export const validateCaseArray = (input: unknown): CaseDefinition[] => zCaseArray.parse(input)
export const validateEvidenceArray = (input: unknown): EvidenceDefinition[] => zEvidenceArray.parse(input)
export const validateTestimonyArray = (input: unknown): TestimonyDefinition[] => zTestimonyArray.parse(input)
export const validateCharacterArray = (input: unknown): CharacterDefinition[] => zCharacterArray.parse(input)
export const validateLocalizationDatabase = (input: unknown): Record<string, LocalizationBundle> =>
  zLocalizationDatabase.parse(input)

type EntityWithId = { id: string }

const toRecord = <T extends EntityWithId>(items: T[]): Record<string, T> =>
  items.reduce<Record<string, T>>((acc, item) => {
    acc[item.id] = item
    return acc
  }, {})

export interface DatabaseSource {
  cases: CaseDefinition[]
  evidence: EvidenceDefinition[]
  testimonies: TestimonyDefinition[]
  characters: CharacterDefinition[]
  localization: Record<string, LocalizationBundle>
}

export const createGameDatabase = (source: DatabaseSource): GameDatabase => ({
  cases: toRecord(source.cases),
  evidence: toRecord(source.evidence),
  testimonies: toRecord(source.testimonies),
  characters: toRecord(source.characters),
  localization: source.localization,
})

