import {
  createGameDatabase,
  type GameDatabase,
  type LocalizationBundle,
  validateCaseArray,
  validateCaseDefinition,
  validateCharacterArray,
  validateCharacterDefinition,
  validateEvidenceArray,
  validateEvidenceDefinition,
  validateLocalizationBundle,
  validateTestimonyArray,
  validateTestimonyDefinition,
} from '@core'

const unwrapModule = (module: unknown) =>
  typeof module === 'object' && module !== null && 'default' in (module as Record<string, unknown>)
    ? (module as Record<string, unknown>).default
    : module

const normaliseCollection = <T>(
  modules: Record<string, unknown>,
  validateSingle: (input: unknown) => T,
  validateArray: (input: unknown) => T[],
): T[] => {
  const results: T[] = []
  for (const module of Object.values(modules)) {
    const raw = unwrapModule(module)
    if (Array.isArray(raw)) {
      results.push(...validateArray(raw))
    } else if (raw !== undefined) {
      results.push(validateSingle(raw))
    }
  }
  return results
}

const loadLocalization = (modules: Record<string, unknown>): Record<string, LocalizationBundle> => {
  const bundles: Record<string, LocalizationBundle> = {}
  for (const [path, module] of Object.entries(modules)) {
    const key = path.split('/').pop()?.replace('.json', '') ?? `lang-${Object.keys(bundles).length}`
    const value = unwrapModule(module)
    if (value) {
      bundles[key] = validateLocalizationBundle(value)
    }
  }
  return bundles
}

export const loadGameDatabase = async (): Promise<GameDatabase> => {
  const caseModules = import.meta.glob('../../../data/cases/**/*.json', { eager: true })
  const evidenceModules = import.meta.glob('../../../data/evidence/**/*.json', { eager: true })
  const testimonyModules = import.meta.glob('../../../data/testimonies/**/*.json', { eager: true })
  const characterModules = import.meta.glob('../../../data/characters/**/*.json', { eager: true })
  const localizationModules = import.meta.glob('../../../data/i18n/*.json', { eager: true })

  const cases = normaliseCollection(caseModules, validateCaseDefinition, validateCaseArray)
  const evidence = normaliseCollection(evidenceModules, validateEvidenceDefinition, validateEvidenceArray)
  const testimonies = normaliseCollection(
    testimonyModules,
    validateTestimonyDefinition,
    validateTestimonyArray,
  )
  const characters = normaliseCollection(
    characterModules,
    validateCharacterDefinition,
    validateCharacterArray,
  )
  const localization = loadLocalization(localizationModules)

  if (!cases.length) {
    throw new Error('No case data found under data/cases')
  }
  if (!testimonies.length) {
    throw new Error('No testimony data found under data/testimonies')
  }
  if (!evidence.length) {
    throw new Error('No evidence data found under data/evidence')
  }

  return createGameDatabase({
    cases,
    evidence,
    testimonies,
    characters,
    localization,
  })
}

